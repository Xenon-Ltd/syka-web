import { createGlobeCanvas } from "./globe-canvas";
import { AUTO_SPIN, type HalftoneDots, halftoneVertices, toRad } from "./globe-math";

export type HalftoneTone = "white" | "blue";

type Rgba = [number, number, number, number];
type HalftoneOptions = {
  tone: HalftoneTone;
  /** ISO codes of the countries that light up. */
  highlighted: ReadonlySet<string>;
  /** Fade the dome out towards the bottom of the box. */
  fade: boolean;
  onReady: () => void;
  onLost: () => void;
};

// Placement of the dome in its box, measured on the still image it replaces.
const RADIUS = 0.5913; // of the box width
const CENTER_X = 0.497; // of the box width
const TOP = 0.283; // of the box height
const FADE_START = 0.534; // of the box height
const FADE_END = 0.96;

// Turned towards the viewer at rest. The box shows only the top of the sphere,
// so it leans far enough forward for West and East Africa to sit on it.
const FACE_LAT = -46;
const FACE_LNG = 12;

// Colour and opacity of sea, land and supported dots.
const COLORS: Record<HalftoneTone, [Rgba, Rgba, Rgba]> = {
  white: [[1, 1, 1, 0.5], [1, 1, 1, 0.8], [0.37, 0.82, 1, 1]],
  blue: [[0.07, 0.56, 0.78, 0.45], [0.07, 0.47, 0.74, 0.75], [0.02, 0.27, 0.62, 1]],
};

const VERTEX = /* glsl */ `
  attribute vec3 aPosition;
  attribute float aKind;
  uniform vec2 uSpin; // cos, sin
  uniform vec2 uTilt; // cos, sin
  uniform vec2 uCenter; // px from the top left
  uniform vec2 uSize; // canvas px
  uniform float uRadius; // px
  uniform float uGap; // px between dots at the centre
  uniform vec2 uFade; // px from the top: start, end
  uniform vec4 uColors[3];
  varying vec4 vColor;
  varying vec3 vNormal;
  varying float vPixels;

  void main() {
    vec3 p = aPosition;
    p = vec3(p.x * uSpin.x + p.z * uSpin.y, p.y, p.z * uSpin.x - p.x * uSpin.y);
    p = vec3(p.x, p.y * uTilt.x - p.z * uTilt.y, p.y * uTilt.y + p.z * uTilt.x);

    vec2 px = uCenter + vec2(p.x, -p.y) * uRadius;
    gl_Position = vec4(px.x / uSize.x * 2.0 - 1.0, 1.0 - px.y / uSize.y * 2.0, 0.0, 1.0);

    float supported = step(1.5, aKind);
    float land = step(0.5, aKind);
    float scale = mix(mix(0.42, 0.52, land), 0.72, supported);
    vPixels = uGap * scale;
    vNormal = p;
    vColor = supported > 0.5 ? uColors[2] : land > 0.5 ? uColors[1] : uColors[0];
    vColor.a *= 1.0 - smoothstep(uFade.x, uFade.y, px.y);
    gl_PointSize = vPixels + 2.0;
    // Dots on the far side, and faded ones, move out of view so they cost no pixels.
    if (p.z < 0.02 || vColor.a < 0.01) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec4 vColor;
  varying vec3 vNormal;
  varying float vPixels;

  void main() {
    // A disc lying on the sphere: squashed towards the edge of the globe.
    vec2 p = (gl_PointCoord - 0.5) * (vPixels + 2.0);
    vec2 outward = normalize(vec2(vNormal.x, -vNormal.y) + 1e-5);
    float along = dot(p, outward) / max(vNormal.z, 0.3);
    float across = dot(p, vec2(-outward.y, outward.x));
    float edge = vPixels * 0.5 - length(vec2(along, across));
    float alpha = vColor.a * smoothstep(-0.5, 0.7, edge);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor.rgb * alpha, alpha);
  }
`;

// Kept between pages, so the globe on the next page carries on from the same angle.
let spin = -toRad(FACE_LNG);

/** The spinning halftone dome behind the hero sections. */
export function createHalftoneScene(
  container: HTMLElement,
  data: HalftoneDots,
  { tone, highlighted, fade, onReady, onLost }: HalftoneOptions,
) {
  const tilt = toRad(FACE_LAT);

  const globe = createGlobeCanvas(container, {
    onReady,
    onLost,
    render({ width, height, pixelRatio, delta }) {
      spin = (spin + AUTO_SPIN * delta) % (Math.PI * 2);
      const w = width * pixelRatio;
      const h = height * pixelRatio;
      const radius = w * RADIUS;
      dots.use();
      gl.uniform2f(dots.uniform("uSpin"), Math.cos(spin), Math.sin(spin));
      gl.uniform2f(dots.uniform("uTilt"), Math.cos(tilt), Math.sin(tilt));
      gl.uniform2f(dots.uniform("uCenter"), w * CENTER_X, h * TOP + radius);
      gl.uniform2f(dots.uniform("uSize"), w, h);
      gl.uniform1f(dots.uniform("uRadius"), radius);
      gl.uniform1f(dots.uniform("uGap"), radius * toRad(data.step));
      gl.uniform2f(dots.uniform("uFade"), h * (fade ? FADE_START : 2), h * (fade ? FADE_END : 3));
      gl.uniform4fv(dots.uniform("uColors"), colors);
      dots.draw(gl.POINTS);
    },
  });

  const { gl } = globe;
  const colors = COLORS[tone].flat();
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const dots = globe.createProgram(
    VERTEX,
    FRAGMENT,
    [{ name: "aPosition", size: 3 }, { name: "aKind", size: 1 }],
    halftoneVertices(data, highlighted),
  );

  globe.drawNow();

  return globe.dispose;
}
