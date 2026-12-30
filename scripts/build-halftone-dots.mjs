// Builds public/globe/halftone.json for the halftone hero globes.
//
// Lays a coarse, evenly spaced grid of dots over the whole sphere, sea
// included, and tags each dot with the country it falls on. Countries come
// from public/globe/dots.json, so this needs no map download.
//
// Usage: node scripts/build-halftone-dots.mjs

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DIR = path.join(process.cwd(), "public/globe");
const STEP = 1.3;
const SEA = -1;

const land = JSON.parse(await readFile(path.join(DIR, "dots.json"), "utf8"));

const toRad = (deg) => (deg * Math.PI) / 180;

// Land dots bucketed by whole degree of latitude.
const buckets = new Map();
const used = new Set();
for (let i = 0; i < land.dots.length; i += 3) {
  const [lat, lng, code] = land.dots.slice(i, i + 3);
  const key = Math.floor(lat);
  if (!buckets.has(key)) buckets.set(key, []);
  buckets.get(key).push([lat, lng, code]);
  used.add(code);
}

function groundDistance(lat, lng, dotLat, dotLng) {
  const dLng = Math.abs(((dotLng - lng + 540) % 360) - 180) * Math.cos(toRad(lat));
  return Math.hypot(dotLat - lat, dLng);
}

/** The country of the closest land dot, or SEA when none is within one land-grid step. */
function countryAt(lat, lng) {
  let best = SEA;
  let bestDistance = land.step * 0.75;
  for (let row = Math.floor(lat) - 1; row <= Math.floor(lat) + 1; row++) {
    for (const [dotLat, dotLng, code] of buckets.get(row) ?? []) {
      const distance = groundDistance(lat, lng, dotLat, dotLng);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = code;
      }
    }
  }
  return best;
}

const rows = [];
const grid = [];
for (let lat = -90 + STEP / 2; lat < 90; lat += STEP) {
  const count = Math.max(1, Math.round((360 * Math.cos(toRad(lat))) / STEP));
  rows.push(count);
  for (let i = 0; i < count; i++) {
    const lng = -180 + ((i + 0.5) * 360) / count;
    grid.push({ lat, lng, code: countryAt(lat, lng) });
  }
}

// A country too small to catch a dot takes the closest one, so it can light up.
const seen = new Set(grid.map(({ code }) => code));
for (const code of used) {
  if (seen.has(code)) continue;
  const index = land.dots.findIndex((value, i) => i % 3 === 2 && value === code);
  const lat = land.dots[index - 2];
  const lng = land.dots[index - 1];
  const taken = new Set([...used].filter((other) => grid.filter((dot) => dot.code === other).length === 1));
  let closest = null;
  let closestDistance = Infinity;
  for (const dot of grid) {
    if (taken.has(dot.code)) continue;
    const distance = groundDistance(lat, lng, dot.lat, dot.lng);
    if (distance < closestDistance) {
      closestDistance = distance;
      closest = dot;
    }
  }
  closest.code = code;
}

// Run-length encoded: [count, codeIndex, count, codeIndex, …] in grid order.
const runs = [];
for (const { code } of grid) {
  if (runs.length && runs[runs.length - 1] === code) runs[runs.length - 2]++;
  else runs.push(1, code);
}

const out = path.join(DIR, "halftone.json");
await writeFile(out, JSON.stringify({ step: STEP, codes: land.codes, rows, runs }));
console.log(`Wrote ${grid.length} dots in ${runs.length / 2} runs to ${out}`);
