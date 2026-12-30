import { createGlobeCanvas } from "./globe-canvas";
import { AUTO_SPIN, type GlobeDots, toLatLng, toRad, toVector, type Vec3 } from "./globe-math";

export type GlobeHover = { code: string; x: number; y: number } | null;

type GlobeOptions = {
  /** ISO codes whose dots light up and respond to hover. */
  highlighted: ReadonlySet<string>;
  /** Pairs of ISO codes joined by an animated payment arc. */
  arcs: [string, string][];
  onHover: (hover: GlobeHover) => void;
  onReady: () => void;
  onLost: () => void;
  /** "cap" shows the top of a large globe; "full" fits the whole sphere. */
  framing?: GlobeFraming;
};

export type GlobeFraming = "cap" | "full";

// Cap framing: share of the globe's radius that shows above the container's
// bottom edge. The container's height sets the globe's size: radius = height / VISIBLE.
const VISIBLE = 0.62;
// Gap above the globe, as a share of its radius, so the glow isn't cut off.
const TOP_PAD = 0.06;
// Full framing: the sphere's radius against half the container's shorter
// side, leaving room for the atmosphere glow (1.14 radii).
const FULL_FIT = 1.18;

// Perspective: a 30° view in which the sphere's outline spans 2 / 2.4 of the frame.
const FOCAL = 1 / Math.tan(toRad(15));
const OUTLINE = 2 / 2.4;
const DISTANCE = 1 / Math.sin(Math.atan(OUTLINE / FOCAL));

// Latitude and longitude turned towards the viewer at rest: Africa. The cap
// tilts back so Europe sits on the visible top; the full sphere needs less.
const FACE_LAT: Record<GlobeFraming, number> = { cap: -22, full: 5 };
const FACE_LNG = 10;

const DRAG_SPIN = 0.005; // rad per px
const FRICTION = 3.5; // per second
const ARC_STEPS = 48;
const ARC_CYCLE = 3.2; // seconds

/** The shaders blend in linear light, so hex colours are converted first. */
function linear(hex: string): Vec3 {
  const channel = (at: number) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [channel(1), channel(3), channel(5)];
}

const COLORS = {
  land: linear("#2f66dc"),
  supported: linear("#5fd0ff"),
  hover: linear("#ffffff"),
  bodyCore: linear("#03070f"),
  bodyRim: linear("#0c2a6b"),
  atmosphere: linear("#1f6fff"),
  arc: linear("#8ecbee"),
};

// Shared by the dots and arcs: turns a point, then projects it to canvas px.
const PROJECT = /* glsl */ `
  uniform vec2 uSpin; // cos, sin
  uniform vec2 uTilt; // cos, sin
  uniform vec2 uCenter; // px from the top left
  uniform vec2 uSize; // canvas px
  uniform float uScale; // px per unit at the picture plane
  const float DISTANCE = ${DISTANCE.toFixed(6)};

  vec3 turn(vec3 p) {
    p = vec3(p.x * uSpin.x + p.z * uSpin.y, p.y, p.z * uSpin.x - p.x * uSpin.y);
    return vec3(p.x, p.y * uTilt.x - p.z * uTilt.y, p.y * uTilt.y + p.z * uTilt.x);
  }
  vec2 project(vec3 p) {
    return uCenter + vec2(p.x, -p.y) * uScale / (DISTANCE - p.z);
  }
  vec4 toClip(vec2 px) {
    return vec4(px.x / uSize.x * 2.0 - 1.0, 1.0 - px.y / uSize.y * 2.0, 0.0, 1.0);
  }
`;

const DOT_VERTEX = /* glsl */ `
  ${PROJECT}
  attribute vec3 aPosition;
  attribute float aSupported;
  attribute float aCode;
  uniform float uDot;
  uniform float uHover;
  uniform vec3 uLand;
  uniform vec3 uSupported;
  uniform vec3 uHoverColor;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSupported;

  void main() {
    vec3 p = turn(aPosition);
    float facing = dot(normalize(p), normalize(vec3(0.0, 0.0, DISTANCE) - p));
    float hovered = aSupported * (1.0 - step(0.5, abs(aCode - uHover)));

    gl_Position = facing < 0.0 ? vec4(2.0, 2.0, 0.0, 1.0) : toClip(project(p));
    // Supported dots get a bigger sprite to make room for their glow.
    gl_PointSize = uDot * mix(1.0, 3.0, aSupported) * (1.0 + hovered * 0.2);

    vColor = mix(mix(uLand, uSupported, aSupported), uHoverColor, hovered);
    vAlpha = smoothstep(0.0, 0.3, facing) * mix(0.7, 1.0, aSupported);
    vSupported = aSupported;
  }
`;

const DOT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSupported;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    // Rounded square core, shrunk inside the larger supported sprite.
    float edge = mix(0.42, 0.19, vSupported);
    float box = max(abs(p.x), abs(p.y));
    float core = 1.0 - smoothstep(edge - 0.06, edge, box);
    float glow = vSupported * pow(max(0.0, 1.0 - length(p) * 2.0), 1.6) * 0.7;
    float alpha = max(core, glow) * vAlpha;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor * alpha, alpha);
  }
`;

const BODY_VERTEX = /* glsl */ `
  ${PROJECT}
  attribute vec2 aCorner;
  uniform float uReach;
  varying vec2 vPlane;
  void main() {
    vPlane = aCorner * uReach;
    gl_Position = toClip(uCenter + vec2(vPlane.x, -vPlane.y) * uScale);
  }
`;

// The dark sphere and the glow around it, ray traced on one square. Neither
// changes as the globe spins, and the sphere hides nothing that is still drawn.
const BODY_FRAGMENT = /* glsl */ `
  uniform vec3 uCore;
  uniform vec3 uRim;
  uniform vec3 uGlow;
  uniform float uPixel;
  varying vec2 vPlane;
  const float DISTANCE = ${DISTANCE.toFixed(6)};
  const float SHELL = 1.14;

  void main() {
    vec3 ray = normalize(vec3(vPlane, -1.0));
    float toMiddle = -DISTANCE * ray.z;
    float miss = DISTANCE * DISTANCE - toMiddle * toMiddle; // squared distance from the centre

    // Back of a larger shell: brightest just outside the globe's edge, fading
    // to nothing at the shell's own outline.
    float farHit = toMiddle + sqrt(max(SHELL * SHELL - miss, 0.0));
    float back = -(DISTANCE + farHit * ray.z) / SHELL;
    float glow = pow(clamp(back / 0.48, 0.0, 1.0), 2.5) * 0.85 * step(miss, SHELL * SHELL);

    float nearHit = toMiddle - sqrt(max(1.0 - miss, 0.0));
    float rim = pow(1.0 - clamp(DISTANCE + nearHit * ray.z, 0.0, 1.0), 2.4);
    float inside = smoothstep(uPixel, -uPixel, sqrt(miss) - 1.0);

    vec4 body = vec4(mix(uCore, uRim, rim), 1.0);
    gl_FragColor = mix(vec4(uGlow * glow, glow), body, inside);
  }
`;

const ARC_VERTEX = /* glsl */ `
  ${PROJECT}
  attribute vec3 aPosition;
  attribute vec3 aNext;
  attribute vec3 aAlong; // position along the arc, side (-1 or 1), phase
  uniform float uTime;
  uniform float uWidth;
  varying vec3 vPoint;
  varying vec2 vAlong;
  varying float vHead;

  void main() {
    vec3 p = turn(aPosition);
    vec2 a = project(p);
    vec2 direction = normalize(project(turn(aNext)) - a + 1e-5);
    vPoint = p;
    vAlong = aAlong.xy;
    // Each arc fires in turn, with a pause before it repeats.
    vHead = fract(uTime + aAlong.z) * 1.8;
    gl_Position = toClip(a + vec2(-direction.y, direction.x) * aAlong.y * uWidth);
  }
`;

const ARC_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vPoint;
  varying vec2 vAlong;
  varying float vHead;
  const float DISTANCE = ${DISTANCE.toFixed(6)};

  void main() {
    // Hidden where the sphere is in front of the arc.
    vec3 eye = vec3(0.0, 0.0, DISTANCE);
    vec3 ray = vPoint - eye;
    float reach = length(ray);
    float toMiddle = -dot(eye, ray / reach);
    float miss = DISTANCE * DISTANCE - toMiddle * toMiddle;
    if (miss < 0.99 && toMiddle - sqrt(0.99 - miss) < reach) discard;

    // A comet: bright head, tail fading out behind it, and a faint trace of
    // the whole route.
    float tail = smoothstep(vHead - 0.35, vHead, vAlong.x) * step(vAlong.x, vHead);
    float alpha = max(tail, 0.07) * (1.0 - smoothstep(0.6, 1.0, abs(vAlong.y)));
    // Adds light without covering what is behind it.
    gl_FragColor = vec4(mix(uColor, vec3(1.0), tail * tail) * alpha, alpha * 0.5);
  }
`;

/** Points of a great-circle route, raised off the surface in the middle. */
function arcPoints(a: Vec3, b: Vec3): Vec3[] {
  const angle = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  const lift = 0.015 + angle * 0.05;
  return Array.from({ length: ARC_STEPS + 2 }, (_, i) => {
    const t = i / ARC_STEPS;
    const from = Math.sin((1 - t) * angle) / Math.sin(angle);
    const to = Math.sin(t * angle) / Math.sin(angle);
    const height = 1.001 + Math.sin(Math.PI * t) * lift;
    return a.map((value, axis) => (value * from + b[axis] * to) * height) as Vec3;
  });
}

/** Two triangles per step of each arc, widened to a ribbon in the shader. */
function arcVertices(routes: [Vec3, Vec3][]) {
  const vertices: number[] = [];
  routes.forEach(([from, to], route) => {
    const points = arcPoints(from, to);
    const corner = (i: number, side: number) =>
      vertices.push(...points[i], ...points[i + 1], i / ARC_STEPS, side, route / routes.length);
    for (let i = 0; i < ARC_STEPS; i++) {
      corner(i, -1);
      corner(i, 1);
      corner(i + 1, -1);
      corner(i + 1, -1);
      corner(i, 1);
      corner(i + 1, 1);
    }
  });
  return new Float32Array(vertices);
}

export function createGlobeScene(
  container: HTMLElement,
  data: GlobeDots,
  { highlighted, arcs, onHover, onReady, onLost, framing = "cap" }: GlobeOptions,
) {
  // Dots, the middle of each country, and dots bucketed by whole degree for hover lookups.
  const count = data.dots.length / 3;
  const vertices = new Float32Array(count * 5);
  const middles = new Map<string, Vec3>();
  const buckets = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const [lat, lng, index] = data.dots.slice(i * 3, i * 3 + 3);
    const code = data.codes[index];
    const v = toVector(lat, lng, 1.001);
    vertices.set([...v, highlighted.has(code) ? 1 : 0, index], i * 5);

    const sum = middles.get(code) ?? [0, 0, 0];
    middles.set(code, [sum[0] + v[0], sum[1] + v[1], sum[2] + v[2]]);

    const key = `${Math.floor(lat)},${Math.floor(lng)}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(i);
    else buckets.set(key, [i]);
  }

  const routes = arcs.flatMap(([from, to]): [Vec3, Vec3][] => {
    const ends = [middles.get(from), middles.get(to)].map((v) => {
      const length = v ? Math.hypot(...v) : 0;
      return v && length ? (v.map((value) => value / length) as Vec3) : null;
    });
    return ends[0] && ends[1] ? [[ends[0], ends[1]]] : [];
  });

  const tilt = toRad(FACE_LAT[framing]);
  let spin = -toRad(FACE_LNG);
  let elapsed = 0;
  let hoverCode: string | null = null;
  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let velocity = 0;

  /** The globe's centre and outline radius in the container, in CSS px. */
  function layout(width: number, height: number) {
    if (framing === "full") {
      return { x: width / 2, y: height / 2, radius: Math.min(width, height) / 2 / FULL_FIT };
    }
    const radius = height / VISIBLE;
    return { x: width / 2, y: radius * (1 + TOP_PAD), radius };
  }

  const globe = createGlobeCanvas(container, {
    onReady,
    onLost,
    isBusy: () => dragging || Math.abs(velocity) > 0.001,
    render({ width, height, pixelRatio, delta }) {
      elapsed += delta;
      if (!dragging) {
        if (Math.abs(velocity) > 0.001) {
          spin += velocity * delta;
          velocity *= Math.exp(-FRICTION * delta);
        } else if (!hoverCode) {
          spin += AUTO_SPIN * delta;
        }
      }

      const { x, y, radius } = layout(width, height);
      const pixels = radius * pixelRatio;
      for (const program of [body, dots, routeLines]) {
        program.use();
        gl.uniform2f(program.uniform("uSpin"), Math.cos(spin), Math.sin(spin));
        gl.uniform2f(program.uniform("uTilt"), Math.cos(tilt), Math.sin(tilt));
        gl.uniform2f(program.uniform("uCenter"), x * pixelRatio, y * pixelRatio);
        gl.uniform2f(program.uniform("uSize"), width * pixelRatio, height * pixelRatio);
        gl.uniform1f(program.uniform("uScale"), (pixels * FOCAL) / OUTLINE);

        if (program === body) {
          gl.uniform1f(program.uniform("uReach"), (OUTLINE / FOCAL) * 1.16);
          gl.uniform1f(program.uniform("uPixel"), 0.75 / pixels);
          gl.uniform3fv(program.uniform("uCore"), COLORS.bodyCore);
          gl.uniform3fv(program.uniform("uRim"), COLORS.bodyRim);
          gl.uniform3fv(program.uniform("uGlow"), COLORS.atmosphere);
        } else if (program === dots) {
          gl.uniform1f(program.uniform("uDot"), Math.max(2, (radius / 800) * 3.2) * pixelRatio);
          gl.uniform1f(program.uniform("uHover"), hoverCode ? data.codes.indexOf(hoverCode) : -1);
          gl.uniform3fv(program.uniform("uLand"), COLORS.land);
          gl.uniform3fv(program.uniform("uSupported"), COLORS.supported);
          gl.uniform3fv(program.uniform("uHoverColor"), COLORS.hover);
        } else {
          gl.uniform1f(program.uniform("uTime"), (elapsed / ARC_CYCLE) % 1);
          gl.uniform1f(program.uniform("uWidth"), Math.max(1, pixels * 0.0038));
          gl.uniform3fv(program.uniform("uColor"), COLORS.arc);
        }
        program.draw(program === dots ? gl.POINTS : gl.TRIANGLES);
      }
    },
  });

  const { canvas, gl } = globe;
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const body = globe.createProgram(
    BODY_VERTEX,
    BODY_FRAGMENT,
    [{ name: "aCorner", size: 2 }],
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
  );
  const dots = globe.createProgram(
    DOT_VERTEX,
    DOT_FRAGMENT,
    [{ name: "aPosition", size: 3 }, { name: "aSupported", size: 1 }, { name: "aCode", size: 1 }],
    vertices,
  );
  const routeLines = globe.createProgram(
    ARC_VERTEX,
    ARC_FRAGMENT,
    [{ name: "aPosition", size: 3 }, { name: "aNext", size: 3 }, { name: "aAlong", size: 3 }],
    arcVertices(routes),
  );

  // Hover and tap
  function countryAt(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const { x, y, radius } = layout(rect.width, rect.height);
    const scale = (radius * FOCAL) / OUTLINE;
    const ray: Vec3 = [(clientX - rect.left - x) / scale, -(clientY - rect.top - y) / scale, -1];
    // Closest crossing of the ray and the sphere.
    const a = ray[0] ** 2 + ray[1] ** 2 + 1;
    const root = DISTANCE ** 2 - a * (DISTANCE ** 2 - 1);
    if (root < 0) return null;
    const t = (DISTANCE - Math.sqrt(root)) / a;
    const { lat, lng } = toLatLng([ray[0] * t, ray[1] * t, DISTANCE - t], spin, tilt);

    let best = -1;
    let bestDistance = (data.step * 1.4) ** 2;
    for (let dLat = -1; dLat <= 1; dLat++) {
      for (let dLng = -1; dLng <= 1; dLng++) {
        for (const i of buckets.get(`${Math.floor(lat) + dLat},${Math.floor(lng) + dLng}`) ?? []) {
          const dy = data.dots[i * 3] - lat;
          const dx = (data.dots[i * 3 + 1] - lng) * Math.cos(toRad(lat));
          const d = dx * dx + dy * dy;
          if (d < bestDistance) {
            bestDistance = d;
            best = i;
          }
        }
      }
    }
    const code = best < 0 ? null : data.codes[data.dots[best * 3 + 2]];
    return code && highlighted.has(code) ? code : null;
  }

  function setHover(code: string | null, clientX = 0, clientY = 0) {
    hoverCode = code;
    const rect = container.getBoundingClientRect();
    onHover(code ? { code, x: clientX - rect.left, y: clientY - rect.top } : null);
  }

  // Drag to spin, with inertia
  function onPointerDown(event: PointerEvent) {
    dragging = true;
    dragMoved = false;
    lastX = event.clientX;
    velocity = 0;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  }

  function onPointerMove(event: PointerEvent) {
    if (dragging) {
      const dx = event.clientX - lastX;
      lastX = event.clientX;
      if (Math.abs(dx) > 0) dragMoved = true;
      spin += dx * DRAG_SPIN;
      velocity = (dx * DRAG_SPIN) / (1 / 60);
      if (dragMoved) setHover(null);
      return;
    }
    if (event.pointerType !== "mouse") return;
    const code = countryAt(event.clientX, event.clientY);
    canvas.style.cursor = code ? "pointer" : "grab";
    setHover(code, event.clientX, event.clientY);
  }

  function onPointerUp(event: PointerEvent) {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = "grab";
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    // A tap (no drag) shows the country under the finger, or clears it.
    if (!dragMoved) setHover(countryAt(event.clientX, event.clientY), event.clientX, event.clientY);
  }

  function onPointerLeave(event: PointerEvent) {
    if (event.pointerType === "mouse" && !dragging) {
      canvas.style.cursor = "grab";
      setHover(null);
    }
  }

  // The listeners go with the canvas when the globe is disposed.
  canvas.style.touchAction = "pan-y";
  canvas.style.cursor = "grab";
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("pointerleave", onPointerLeave);

  globe.drawNow();

  return globe.dispose;
}
