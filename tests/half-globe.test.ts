import { describe, expect, it } from "vitest";
import { DEPTH_BANDS, buildSvg, placeDots, projectOrthographic, sphereGrid } from "@/scripts/half-globe.mjs";

const center = { lat: -28, lng: 16 };

describe("projectOrthographic", () => {
  it("puts the view center at the front of the sphere", () => {
    const p = projectOrthographic(center.lat, center.lng, center);
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(1);
  });

  it("puts a point 90 degrees north of the center on the rim, above it", () => {
    const p = projectOrthographic(center.lat + 90, center.lng, center);
    expect(p.y).toBeCloseTo(1);
    expect(p.z).toBeCloseTo(0);
  });

  it("puts points east of the center to the right", () => {
    expect(projectOrthographic(center.lat, center.lng + 30, center).x).toBeGreaterThan(0);
    expect(projectOrthographic(center.lat, center.lng - 30, center).x).toBeLessThan(0);
  });

  it("puts the far side behind the sphere", () => {
    expect(projectOrthographic(-center.lat, center.lng + 180, center).z).toBeCloseTo(-1);
  });
});

describe("placeDots", () => {
  const frame = { width: 1600, height: 600, radius: 760, top: 40, center };

  it("drops dots on the far side and below the crop", () => {
    const far = [-center.lat, center.lng + 180, 0];
    // The view center is at y = top + radius = 800, below the 600 px crop.
    const belowCrop = [center.lat, center.lng, 0];
    expect(placeDots([...far, ...belowCrop], frame)).toEqual([]);
  });

  it("keeps a dot in the top cap and gives the rim dots the first band", () => {
    const nearRim = [center.lat + 85, center.lng, 0];
    const placed = placeDots(nearRim, frame);
    expect(placed).toHaveLength(1);
    expect(placed[0].x).toBe(800);
    expect(placed[0].y).toBeLessThan(frame.top + 80);
    expect(placed[0].band).toBe(0);
  });

  it("gives dots that face the viewer the last band", () => {
    const front = [center.lat + 30, center.lng, 0];
    expect(placeDots(front, frame)[0].band).toBe(DEPTH_BANDS.length - 1);
  });
});

describe("buildSvg", () => {
  it("writes one path per band that has dots", () => {
    const svg = buildSvg(
      [
        { x: 10, y: 20, band: 0 },
        { x: 30, y: 40, band: 0 },
        { x: 50, y: 60, band: 3 },
      ],
      { width: 100, height: 80, color: "#000" },
    );
    expect(svg.match(/<path /g)).toHaveLength(2);
    expect(svg).toContain('d="M10 20h0M30 40h0"');
    expect(svg).toContain('viewBox="0 0 100 80"');
  });

  it("draws the sphere dots first, under the land dots", () => {
    const svg = buildSvg([{ x: 1, y: 1, band: 2 }], { width: 10, height: 10, color: "#000", sphere: [{ x: 5, y: 5 }] });
    expect(svg.indexOf("M5 5h0")).toBeLessThan(svg.indexOf("M1 1h0"));
  });
});

describe("sphereGrid", () => {
  it("covers every latitude band with fewer dots towards the poles", () => {
    const flat = sphereGrid(10);
    const lats = new Map<number, number>();
    for (let i = 0; i < flat.length; i += 3) lats.set(flat[i], (lats.get(flat[i]) ?? 0) + 1);
    expect(lats.size).toBe(18);
    expect(lats.get(5)).toBeGreaterThan(lats.get(85) ?? 0);
  });
});
