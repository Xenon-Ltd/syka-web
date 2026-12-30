// The parts every WebGL globe shares: canvas, shader programs, sizing and a
// render loop that only runs while the globe can be seen.

/** Sharper screens than this gain little on small dots, but cost far more pixels. */
const MAX_PIXEL_RATIO = 1.5;
// Wait between frames before asking for the next one. With the display's own
// wait added, this gives about 30 frames per second.
const FRAME_GAP_MS = 24;

type Attribute = { name: string; size: number };

export type GlobeProgram = {
  uniform: (name: string) => WebGLUniformLocation | null;
  use: () => void;
  draw: (mode: number) => void;
};

export type GlobeFrame = { width: number; height: number; pixelRatio: number; delta: number };

type GlobeCanvasOptions = {
  onReady: () => void;
  /** The browser dropped the WebGL context, so the canvas is blank. */
  onLost: () => void;
  render: (frame: GlobeFrame) => void;
  /** Draw every display frame, for example during a drag. */
  isBusy?: () => boolean;
};

export function createGlobeCanvas(container: HTMLElement, { onReady, onLost, render, isBusy }: GlobeCanvasOptions) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) throw new Error("WebGL is not available");

  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);
  gl.enable(gl.BLEND);

  function compile(type: number, source: string) {
    const shader = gl!.createShader(type)!;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    return shader;
  }

  /** Builds a program and uploads its vertices, interleaved in attribute order. */
  function createProgram(vertex: string, fragment: string, attributes: Attribute[], vertices: Float32Array): GlobeProgram {
    const program = gl!.createProgram()!;
    gl!.attachShader(program, compile(gl!.VERTEX_SHADER, vertex));
    gl!.attachShader(program, compile(gl!.FRAGMENT_SHADER, `precision highp float;\n${fragment}`));
    gl!.linkProgram(program);
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) {
      const reason = gl!.getProgramInfoLog(program);
      dispose();
      throw new Error(`Globe shader failed: ${reason}`);
    }

    const buffer = gl!.createBuffer();
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
    gl!.bufferData(gl!.ARRAY_BUFFER, vertices, gl!.STATIC_DRAW);

    const floats = attributes.reduce((sum, { size }) => sum + size, 0);
    const locations = attributes.map(({ name }) => gl!.getAttribLocation(program, name));
    const uniforms = new Map<string, WebGLUniformLocation | null>();

    return {
      uniform(name) {
        if (!uniforms.has(name)) uniforms.set(name, gl!.getUniformLocation(program, name));
        return uniforms.get(name)!;
      },
      use() {
        gl!.useProgram(program);
        gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
        let offset = 0;
        attributes.forEach(({ size }, i) => {
          gl!.enableVertexAttribArray(locations[i]);
          gl!.vertexAttribPointer(locations[i], size, gl!.FLOAT, false, floats * 4, offset * 4);
          offset += size;
        });
      },
      draw(mode) {
        gl!.drawArrays(mode, 0, vertices.length / floats);
        locations.forEach((location) => gl!.disableVertexAttribArray(location));
      },
    };
  }

  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  function resize() {
    width = container.clientWidth;
    height = container.clientHeight;
    pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    gl!.viewport(0, 0, canvas.width, canvas.height);
  }

  let timer = 0;
  let frameId = 0;
  let lastTime = 0;
  let onScreen = false;
  let lost = false;
  let firstFrame = true;

  function draw() {
    if (!width || !height || lost) return;
    const now = performance.now();
    const delta = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    render({ width, height, pixelRatio, delta });
    if (firstFrame) {
      firstFrame = false;
      onReady();
    }
  }

  function requestFrame() {
    timer = 0;
    frameId = requestAnimationFrame(() => {
      frameId = 0;
      draw();
      schedule();
    });
  }

  function schedule() {
    if (timer || frameId || !onScreen || lost || document.hidden) return;
    if (isBusy?.()) requestFrame();
    else timer = window.setTimeout(requestFrame, FRAME_GAP_MS);
  }

  function pause() {
    window.clearTimeout(timer);
    cancelAnimationFrame(frameId);
    timer = 0;
    frameId = 0;
  }

  function resume() {
    lastTime = performance.now();
    schedule();
  }

  // Resizing clears the canvas, so draw again at once to avoid a blank flash.
  const resizeObserver = new ResizeObserver(() => {
    resize();
    if (!firstFrame && onScreen) draw();
  });
  resizeObserver.observe(container);

  const visibilityObserver = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) resume();
    else pause();
  });
  visibilityObserver.observe(container);

  const onVisibilityChange = () => (document.hidden ? pause() : resume());
  document.addEventListener("visibilitychange", onVisibilityChange);

  const onContextLost = () => {
    lost = true;
    pause();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);

  function dispose() {
    pause();
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    // Frees every buffer and program of this canvas.
    gl!.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  }

  /** Draws the first frame now, instead of waiting for the loop. Call it once the programs exist. */
  function drawNow() {
    resize();
    lastTime = performance.now();
    draw();
  }

  return { canvas, gl, createProgram, drawNow, dispose };
}
