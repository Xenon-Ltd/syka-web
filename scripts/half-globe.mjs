// Pure math for the personal hero's dotted half globe.
// scripts/build-half-globe.mjs uses it to write a static SVG, so the browser
// downloads an image and runs no globe code. tests/half-globe.test.ts covers it.

const RAD = Math.PI / 180;

/**
 * Orthographic projection of a point on a unit sphere seen from above `center`.
 * x points east, y points north, z points to the viewer (z <= 0 is the far side).
 * @param {number} lat
 * @param {number} lng
 * @param {{ lat: number; lng: number }} center
 * @returns {{ x: number; y: number; z: number }}
 */
export function projectOrthographic(lat, lng, center) {
  const phi = lat * RAD;
  const phi0 = center.lat * RAD;
  const dLambda = (lng - center.lng) * RAD;
  return {
    x: Math.cos(phi) * Math.sin(dLambda),
    y: Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(dLambda),
    z: Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(dLambda),
  };
}

/**
 * Depth bands, from the rim to the front. Dots near the rim are smaller and
 * fainter, which gives the flat image its curve.
 * @type {readonly { minZ: number; size: number; opacity: number }[]}
 */
export const DEPTH_BANDS = [
  { minZ: 0, size: 3, opacity: 0.4 },
  { minZ: 0.3, size: 3.8, opacity: 0.65 },
  { minZ: 0.55, size: 4.5, opacity: 0.85 },
  { minZ: 0.8, size: 5, opacity: 1 },
];

/** The faint dots that draw the whole sphere, so its outline shows over the oceans. */
export const SPHERE_DOT = { size: 2.4, opacity: 0.3 };

/**
 * An even grid over the whole sphere, in the same flat format as the land dots.
 * Each row spaces its dots by the same ground distance, as scripts/build-globe-dots.mjs does.
 * @param {number} step degrees between rows
 * @returns {number[]}
 */
export function sphereGrid(step) {
  /** @type {number[]} */
  const flat = [];
  for (let lat = -90 + step / 2; lat < 90; lat += step) {
    const count = Math.max(1, Math.round((360 / step) * Math.cos(lat * RAD)));
    for (let i = 0; i < count; i++) flat.push(lat, -180 + (360 * (i + 0.5)) / count, 0);
  }
  return flat;
}

/**
 * Places each dot in the SVG, keeping only dots on the near side and inside the crop.
 * @param {number[]} flatDots `[lat, lng, codeIndex, …]` as in public/globe/dots.json
 * @param {{ width: number; height: number; radius: number; top: number; center: { lat: number; lng: number } }} frame
 *   The sphere's top edge sits `top` px below the top of the image; the image cuts it at `height`.
 * @returns {{ x: number; y: number; band: number }[]}
 */
export function placeDots(flatDots, frame) {
  const cx = frame.width / 2;
  const cy = frame.top + frame.radius;
  /** @type {{ x: number; y: number; band: number }[]} */
  const placed = [];

  for (let i = 0; i < flatDots.length; i += 3) {
    const p = projectOrthographic(flatDots[i], flatDots[i + 1], frame.center);
    if (p.z <= 0) continue;
    const x = Math.round(cx + p.x * frame.radius);
    const y = Math.round(cy - p.y * frame.radius);
    if (y > frame.height || x < 0 || x > frame.width) continue;

    let band = 0;
    for (let b = DEPTH_BANDS.length - 1; b >= 0; b--) {
      if (p.z >= DEPTH_BANDS[b].minZ) {
        band = b;
        break;
      }
    }
    placed.push({ x, y, band });
  }
  return placed;
}

/**
 * One path per depth band. Each dot is a zero-length segment with a round cap,
 * which is far smaller than one <circle> per dot.
 * @param {{ x: number; y: number; band: number }[]} placed land dots
 * @param {{ width: number; height: number; color: string; sphere?: { x: number; y: number }[] }} options
 *   `sphere`: faint dots drawn under the land dots.
 * @returns {string}
 */
export function buildSvg(placed, { width, height, color, sphere = [] }) {
  const pathFor = (/** @type {{ x: number; y: number }[]} */ dots, /** @type {{ size: number; opacity: number }} */ style) => {
    const d = dots.map((dot) => `M${dot.x} ${dot.y}h0`).join("");
    return d ? `<path d="${d}" stroke-width="${style.size}" stroke-opacity="${style.opacity}"/>` : "";
  };
  const paths = [
    pathFor(sphere, SPHERE_DOT),
    ...DEPTH_BANDS.map((band, index) => pathFor(placed.filter((dot) => dot.band === index), band)),
  ].join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" fill="none" stroke="${color}" stroke-linecap="round">${paths}</svg>\n`;
}
