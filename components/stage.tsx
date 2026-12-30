"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { clock } from "@/lib/format";
import { homeGeometry, layout, paint, type Marks, type View } from "@/lib/layouts";
import { Axes } from "./axes";
import { useHistory } from "./history";

const VERT = `#version 300 es
in vec2 aFrom; in vec2 aTo;
in vec2 aShapeFrom; in vec2 aShapeTo; // rotation, length
in vec4 aColorFrom; in vec4 aColorTo;
in float aOrder;
uniform vec2 uSize; uniform float uDpr; uniform float uT; uniform float uStagger;
uniform vec2 uCenter; uniform float uSpin;
out vec4 vColor; out float vRot; out float vLen; out float vBox;
void main() {
  float t = clamp(uT * (1.0 + uStagger) - aOrder * uStagger, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vec2 p = mix(aFrom, aTo, t) - uCenter;
  float s = sin(uSpin), c = cos(uSpin);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + uCenter;
  vec2 shape = mix(aShapeFrom, aShapeTo, t);
  vRot = shape.x + uSpin;
  vLen = shape.y * uDpr;
  vBox = vLen + 3.0 * uDpr;
  vColor = mix(aColorFrom, aColorTo, t);
  gl_PointSize = vColor.a < 0.004 ? 0.0 : vBox;
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
}`;
const FRAG = `#version 300 es
precision highp float;
in vec4 vColor; in float vRot; in float vLen; in float vBox;
uniform float uDpr;
out vec4 o;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * vBox;
  float s = sin(vRot), c = cos(vRot);
  vec2 q = vec2(p.x * c + p.y * s, -p.x * s + p.y * c);
  float w = 0.65 * uDpr;
  float a = smoothstep(w + 0.6, w - 0.4, abs(q.x)) * smoothstep(vLen * 0.5 + 0.6, vLen * 0.5 - 0.4, abs(q.y));
  o = vec4(vColor.rgb, 1.0) * (vColor.a * a);
}`;

class Renderer {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private bufs: Record<string, WebGLBuffer> = {};
  private from: Marks | null = null;
  private to: Marks | null = null;
  private t0 = 0;
  private dur = 1;
  private stagger = 0;
  private raf = 0;
  private w = 1;
  private h = 1;
  private dpr = 1;
  spin = 0;
  center: [number, number] = [0, 0];

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link failed");
    this.prog = p;
    gl.useProgram(p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private attr(name: string, data: Float32Array | Uint8Array, size: number, type: number, norm = false) {
    const gl = this.gl;
    const loc = gl.getAttribLocation(this.prog, name);
    this.bufs[name] ??= gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs[name]);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, type, norm, 0, 0);
  }

  resize(w: number, h: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  /** Freezes whatever is on screen now, so a new target can start from it. */
  private current(): Marks | null {
    const { from: a, to: b } = this;
    if (!a || !b) return null;
    const T = Math.min(1, (performance.now() - this.t0) / this.dur);
    const c: Marks = { n: b.n, x: new Float32Array(b.n), y: new Float32Array(b.n), rot: new Float32Array(b.n), len: new Float32Array(b.n), color: new Uint8Array(b.n * 4) };
    const s = Math.sin(this.spin);
    const k = Math.cos(this.spin);
    const [cx, cy] = this.center;
    for (let i = 0; i < b.n; i++) {
      let t = Math.max(0, Math.min(1, T * (1 + this.stagger) - (i / b.n) * this.stagger));
      t = t * t * (3 - 2 * t);
      const px = a.x[i] + (b.x[i] - a.x[i]) * t - cx;
      const py = a.y[i] + (b.y[i] - a.y[i]) * t - cy;
      c.x[i] = px * k - py * s + cx;
      c.y[i] = px * s + py * k + cy;
      c.rot[i] = a.rot[i] + (b.rot[i] - a.rot[i]) * t + this.spin;
      c.len[i] = a.len[i] + (b.len[i] - a.len[i]) * t;
      for (let q = i * 4; q < i * 4 + 4; q++) c.color[q] = a.color[q] + (b.color[q] - a.color[q]) * t;
    }
    return c;
  }

  show(to: Marks, opts: { fresh: boolean; dur: number; stagger: number; keepSpin: boolean }) {
    let from: Marks | null = null;
    if (!opts.fresh) {
      if (opts.keepSpin) {
        const s = this.spin;
        this.spin = 0;
        from = this.current();
        this.spin = s;
      } else from = this.current();
    }
    if (!from) {
      from = { ...to, color: to.color.slice() };
      for (let i = 3; i < from.color.length; i += 4) from.color[i] = 0;
    }
    if (!opts.keepSpin) this.spin = 0;
    this.from = from;
    this.to = to;
    const gl = this.gl;
    const pair = (a: Float32Array, b: Float32Array) => {
      const v = new Float32Array(to.n * 2);
      for (let i = 0; i < to.n; i++) {
        v[i * 2] = a[i];
        v[i * 2 + 1] = b[i];
      }
      return v;
    };
    this.attr("aFrom", pair(from.x, from.y), 2, gl.FLOAT);
    this.attr("aTo", pair(to.x, to.y), 2, gl.FLOAT);
    this.attr("aShapeFrom", pair(from.rot, from.len), 2, gl.FLOAT);
    this.attr("aShapeTo", pair(to.rot, to.len), 2, gl.FLOAT);
    this.attr("aColorFrom", from.color, 4, gl.UNSIGNED_BYTE, true);
    this.attr("aColorTo", to.color, 4, gl.UNSIGNED_BYTE, true);
    this.attr("aOrder", Float32Array.from({ length: to.n }, (_, i) => i / to.n), 1, gl.FLOAT);
    this.t0 = performance.now();
    this.dur = Math.max(1, opts.dur);
    this.stagger = opts.stagger;
    this.draw();
  }

  draw = () => {
    cancelAnimationFrame(this.raf);
    const gl = this.gl;
    const T = Math.min(1, (performance.now() - this.t0) / this.dur);
    const u = (n: string) => gl.getUniformLocation(this.prog, n);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.to) return;
    gl.uniform2f(u("uSize"), this.w, this.h);
    gl.uniform1f(u("uDpr"), this.dpr);
    gl.uniform1f(u("uT"), T);
    gl.uniform1f(u("uStagger"), this.stagger);
    gl.uniform2f(u("uCenter"), ...this.center);
    gl.uniform1f(u("uSpin"), this.spin);
    gl.drawArrays(gl.POINTS, 0, this.to.n);
    if (T < 1) this.raf = requestAnimationFrame(this.draw);
  };

  stop() {
    cancelAnimationFrame(this.raf);
  }
}

const CELL = 14;

export function Stage({ view }: { view: View }) {
  const { data, analysis, focus, setFocus } = useHistory();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const spinner = useRef<SVGGElement>(null);
  const gl = useRef<Renderer | null>(null);
  const shown = useRef<{ analysis: unknown; view: View; w: number } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [flat, setFlat] = useState(false);
  const [life, setLife] = useState(0);

  useEffect(() => {
    const el = canvas.current!;
    // Phones take the graphics context away from pages in the background. Start again on a fresh canvas.
    const lost = (e: Event) => {
      e.preventDefault();
      gl.current?.stop();
      setLife((n) => n + 1);
    };
    el.addEventListener("webglcontextlost", lost);
    try {
      gl.current = new Renderer(el);
    } catch {
      // A canvas that has handed out a WebGL context can't give a 2D one, so start over with a clean copy.
      gl.current = null;
      setFlat(true);
    }
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(box.current!);
    return () => {
      ro.disconnect();
      el.removeEventListener("webglcontextlost", lost);
      gl.current?.stop();
      shown.current = null;
    };
  }, [life]);

  const marks = useMemo(
    () => (data && analysis && size.w ? layout(view, data, analysis, size.w, size.h, focus) : null),
    [data, analysis, size, view, focus],
  );

  // Buckets of nearby marks, so hovering 100k plays stays instant.
  const grid = useMemo(() => {
    const g = new Map<number, number[]>();
    if (marks)
      for (let i = 0; i < marks.n; i++) {
        if (marks.color[i * 4 + 3] < 40) continue;
        const key = Math.floor(marks.x[i] / CELL) * 4096 + Math.floor(marks.y[i] / CELL);
        const list = g.get(key);
        if (list) list.push(i);
        else g.set(key, [i]);
      }
    return g;
  }, [marks]);

  useLayoutEffect(() => {
    if (!marks || !analysis || !canvas.current) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const was = shown.current;
    const r = gl.current;
    if (!r) {
      const dpr = window.devicePixelRatio || 1;
      canvas.current.width = size.w * dpr;
      canvas.current.height = size.h * dpr;
      const ctx = canvas.current.getContext("2d");
      if (ctx) {
        ctx.scale(dpr, dpr);
        paint(ctx, marks);
      }
      return;
    }
    r.resize(size.w, size.h);
    const fresh = !was || was.analysis !== analysis;
    const moved = !fresh && was.view !== view;
    const keepSpin = !fresh && !moved && was.w === size.w;
    r.show(marks, { fresh, dur: calm ? 1 : !was ? 2600 : moved ? 1300 : 450, stagger: fresh ? 1.6 : moved ? 0.35 : 0, keepSpin });
    if (!keepSpin) spinner.current?.setAttribute("transform", "");
    const g = homeGeometry(analysis, size.w, size.h);
    r.center = [g.cx, g.cy];
    shown.current = { analysis, view, w: size.w };
  }, [marks, analysis, view, size, flat, life]);

  const setSpin = (v: number) => {
    if (!gl.current || !analysis) return;
    gl.current.spin = v;
    gl.current.draw();
    const [cx, cy] = gl.current.center;
    spinner.current?.setAttribute("transform", `rotate(${(v * 180) / Math.PI} ${cx} ${cy})`);
  };

  const find = (px: number, py: number) => {
    if (!marks) return -1;
    const spin = gl.current?.spin ?? 0;
    const [cx, cy] = gl.current?.center ?? [0, 0];
    const dx = px - cx;
    const dy = py - cy;
    const x = dx * Math.cos(-spin) - dy * Math.sin(-spin) + cx;
    const y = dx * Math.sin(-spin) + dy * Math.cos(-spin) + cy;
    let best = -1;
    let bd = 12 ** 2;
    const gx = Math.floor(x / CELL);
    const gy = Math.floor(y / CELL);
    for (let i = gx - 1; i <= gx + 1; i++)
      for (let j = gy - 1; j <= gy + 1; j++)
        for (const k of grid.get(i * 4096 + j) ?? []) {
          const q = (marks.x[k] - x) ** 2 + (marks.y[k] - y) ** 2;
          if (q < bd) {
            bd = q;
            best = k;
          }
        }
    return best;
  };

  const drag = useRef<{ a: number; spin: number; moved: boolean } | null>(null);
  const at = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const angle = (x: number, y: number) => {
    const [cx, cy] = gl.current?.center ?? [0, 0];
    return Math.atan2(y - cy, x - cx);
  };
  const hideTip = () => tip.current && (tip.current.hidden = true);

  return (
    <div
      ref={box}
      className={`stage stage-${view}`}
      onPointerDown={(e) => {
        const [x, y] = at(e);
        drag.current = { a: angle(x, y), spin: gl.current?.spin ?? 0, moved: false };
      }}
      onPointerMove={(e) => {
        const [x, y] = at(e);
        const g = drag.current;
        if (g && view === "home" && e.buttons) {
          const turn = angle(x, y) - g.a;
          if (Math.abs(turn) > 0.02) g.moved = true;
          if (g.moved) {
            box.current!.setPointerCapture(e.pointerId);
            setSpin(g.spin + turn);
            hideTip();
            return;
          }
        }
        const k = find(x, y);
        const el = tip.current!;
        if (k < 0 || !data || !analysis) {
          el.hidden = true;
          box.current!.style.cursor = view === "home" ? "grab" : "";
          return;
        }
        const row = analysis.rows[k];
        const t = data.tracks[data.track[row]];
        el.children[0].textContent = t.name;
        el.children[1].textContent = data.artists[t.artist];
        el.children[2].textContent = clock(data.start[row]);
        el.hidden = false;
        const left = Math.min(size.w - el.offsetWidth - 4, Math.max(4, x + 14));
        el.style.transform = `translate(${left}px, ${y > size.h - 100 ? y - el.offsetHeight - 12 : y + 14}px)`;
        box.current!.style.cursor = "pointer";
      }}
      onPointerUp={(e) => {
        const g = drag.current;
        drag.current = null;
        if (g?.moved || !data || !analysis) return;
        const k = find(...at(e));
        if (k >= 0) setFocus({ type: "artist", id: data.tracks[data.track[analysis.rows[k]]].artist });
      }}
      onPointerCancel={() => {
        drag.current = null;
        hideTip();
      }}
      onPointerLeave={hideTip}
    >
      <canvas key={flat ? "2d" : `gl${life}`} ref={canvas} aria-hidden="true" />
      {data && analysis && size.w > 0 && <Axes view={view} w={size.w} h={size.h} spinner={spinner} />}
      <div ref={tip} className="tip" hidden aria-hidden="true">
        <strong />
        <span />
        <span />
      </div>
    </div>
  );
}
