// Pure geometry and data helpers for the WebGL globes. The sphere has radius 1,
// y points north, and longitude 0 faces the viewer (+z).

/** Output of scripts/build-globe-dots.mjs: land only, fine grid. */
export type GlobeDots = {
  step: number;
  codes: string[];
  /** Flat [lat, lng, codeIndex, …] list. */
  dots: number[];
};

/** Output of scripts/build-halftone-dots.mjs: the whole sphere, coarse grid. */
export type HalftoneDots = {
  step: number;
  codes: string[];
  /** Dots in each row, from south to north. */
  rows: number[];
  /** Run-length encoded [count, codeIndex, …] in row order; -1 is sea. */
  runs: number[];
};

export type Vec3 = [number, number, number];

/** Speed of the idle spin, in radians per second. */
export const AUTO_SPIN = 0.045;

export const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

export function toVector(lat: number, lng: number, radius = 1): Vec3 {
  const phi = toRad(lat);
  const lambda = toRad(lng);
  return [
    radius * Math.cos(phi) * Math.sin(lambda),
    radius * Math.sin(phi),
    radius * Math.cos(phi) * Math.cos(lambda),
  ];
}

/**
 * The latitude and longitude at a point on the turned globe. The shaders turn
 * it by `spin` about its axis, then by `tilt` towards the viewer; this undoes both.
 */
export function toLatLng([x, y, z]: Vec3, spin: number, tilt: number) {
  const localY = y * Math.cos(tilt) + z * Math.sin(tilt);
  const spunZ = z * Math.cos(tilt) - y * Math.sin(tilt);
  const localX = x * Math.cos(spin) - spunZ * Math.sin(spin);
  const localZ = spunZ * Math.cos(spin) + x * Math.sin(spin);
  return { lat: toDeg(Math.asin(Math.min(1, Math.max(-1, localY)))), lng: toDeg(Math.atan2(localX, localZ)) };
}

/** Kind of dot, as the halftone shader reads it. */
export const SEA = 0;
export const LAND = 1;
export const SUPPORTED = 2;

/** Expands the halftone data to flat [x, y, z, kind, …] vertices. */
export function halftoneVertices({ step, codes, rows, runs }: HalftoneDots, highlighted: ReadonlySet<string>) {
  const total = rows.reduce((sum, count) => sum + count, 0);
  const vertices = new Float32Array(total * 4);
  let run = 0;
  let left = runs[0];
  let offset = 0;
  rows.forEach((count, row) => {
    const lat = -90 + step * (row + 0.5);
    for (let i = 0; i < count; i++) {
      while (left === 0) {
        run += 2;
        left = runs[run];
      }
      left--;
      const code = runs[run + 1];
      const kind = code < 0 ? SEA : highlighted.has(codes[code]) ? SUPPORTED : LAND;
      vertices.set([...toVector(lat, -180 + ((i + 0.5) * 360) / count), kind], offset);
      offset += 4;
    }
  });
  return vertices;
}
