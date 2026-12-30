import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type HalftoneDots, halftoneVertices, SEA, SUPPORTED, toLatLng, toRad, toVector } from "@/components/business/globe-math";
import { supportedCountryCodes } from "@/lib/countries";

const data = JSON.parse(readFileSync("public/globe/halftone.json", "utf8")) as HalftoneDots;
const total = data.rows.reduce((sum, count) => sum + count, 0);
const kinds = (vertices: Float32Array) => Array.from({ length: total }, (_, i) => vertices[i * 4 + 3]);

describe("halftone dot data", () => {
  it("covers every dot in the grid exactly once", () => {
    const covered = data.runs.reduce((sum, value, i) => (i % 2 ? sum : sum + value), 0);
    expect(covered).toBe(total);
  });

  it("has at least one dot for every supported country", () => {
    const drawn = new Set(data.runs.filter((_, i) => i % 2).map((code) => data.codes[code]));
    expect([...supportedCountryCodes].filter((code) => !drawn.has(code))).toEqual([]);
  });

  it("puts every dot on the unit sphere", () => {
    const vertices = halftoneVertices(data, supportedCountryCodes);
    for (let i = 0; i < total; i++) {
      expect(Math.hypot(vertices[i * 4], vertices[i * 4 + 1], vertices[i * 4 + 2])).toBeCloseTo(1, 4);
    }
  });

  it("lights up only the highlighted countries", () => {
    const vertices = halftoneVertices(data, new Set(["GH"]));
    const lit = kinds(vertices).flatMap((kind, i) => (kind === SUPPORTED ? [i * 4] : []));
    expect(lit.length).toBeGreaterThan(0);
    for (const at of lit) {
      const { lat, lng } = toLatLng([vertices[at], vertices[at + 1], vertices[at + 2]], 0, 0);
      expect(Math.abs(lat - 7.9)).toBeLessThan(5);
      expect(Math.abs(lng + 1.2)).toBeLessThan(4);
    }
    expect(kinds(halftoneVertices(data, new Set()))).not.toContain(SUPPORTED);
  });

  it("leaves most of the sphere as sea", () => {
    const sea = kinds(halftoneVertices(data, supportedCountryCodes)).filter((kind) => kind === SEA).length;
    expect(sea / total).toBeGreaterThan(0.6);
    expect(sea / total).toBeLessThan(0.8);
  });
});

describe("toLatLng", () => {
  it("undoes the turn that the shaders apply", () => {
    const spin = 0.7;
    const tilt = toRad(-22);
    const [x, y, z] = toVector(5.6, -0.2);
    // The same steps as `turn` in globe-scene.ts.
    const spunX = x * Math.cos(spin) + z * Math.sin(spin);
    const spunZ = z * Math.cos(spin) - x * Math.sin(spin);
    const { lat, lng } = toLatLng(
      [spunX, y * Math.cos(tilt) - spunZ * Math.sin(tilt), y * Math.sin(tilt) + spunZ * Math.cos(tilt)],
      spin,
      tilt,
    );
    expect(lat).toBeCloseTo(5.6);
    expect(lng).toBeCloseTo(-0.2);
  });
});
