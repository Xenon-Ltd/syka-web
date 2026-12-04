// Builds public/personal/half-globe.svg, the dotted half globe behind the
// personal hero cards. It reads the land dots from public/globe/dots.json
// (built by scripts/build-globe-dots.mjs).
//
// Usage: node scripts/build-half-globe.mjs

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildSvg, placeDots, sphereGrid } from "./half-globe.mjs";

const SOURCE = path.join(process.cwd(), "public/globe/dots.json");
const OUT = path.join(process.cwd(), "public/personal/half-globe.svg");

// The view is tilted south of the equator, so Africa and Europe face the
// viewer in the top cap that the hero shows.
const FRAME = {
  width: 1600,
  height: 600,
  radius: 760,
  top: 40,
  center: { lat: -28, lng: 16 },
};

const COLOR = "#B4BCC8";
// Twice the land spacing, so the sphere dots stay a light texture.
const SPHERE_STEP = 1.8;

const data = JSON.parse(await readFile(SOURCE, "utf8"));
const placed = placeDots(data.dots, FRAME);
const sphere = placeDots(sphereGrid(SPHERE_STEP), FRAME);
const svg = buildSvg(placed, { width: FRAME.width, height: FRAME.height, color: COLOR, sphere });

await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, svg);
console.log(`Wrote ${placed.length} dots (${(svg.length / 1024).toFixed(1)} KB) to ${path.relative(process.cwd(), OUT)}`);
