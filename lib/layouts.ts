import { DAY, type Analysis, type Dataset } from "./types";

export type View = "home" | "eras" | "obsessions" | "loyalty" | "rhythm" | "method";
export type Highlight = { type: "artist" | "track"; id: number } | null;

export const ACCENT = "#2438ff";
/** Neighbours are kept far apart in hue and lightness; the latest era always gets the accent. */
const ERA = ["#2438ff", "#e2492f", "#0b7a5c", "#b3267f", "#c07f00", "#10181f", "#0084a8", "#7a49d6"];
export const eraColor = (i: number, n: number) => ERA[(n - 1 - i) % ERA.length];
export const kindColor = (i: number) => ["#2438ff", "#e2492f", "#0b7a5c", "#c07f00", "#b3267f"][i % 5];

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const INK = rgb("#111417");

export interface Marks {
  n: number;
  x: Float32Array;
  y: Float32Array;
  /** Rotation in radians; 0 is an upright tick */
  rot: Float32Array;
  /** Tick length in px */
  len: Float32Array;
  /** r, g, b, a in 0–255 */
  color: Uint8Array;
}

const yearFrac = (t: number) => {
  const y = new Date(t).getFullYear();
  const a = new Date(y, 0, 1).getTime();
  return y + (t - a) / (new Date(y + 1, 0, 1).getTime() - a);
};
const hourOf = (t: number) => {
  const d = new Date(t);
  return d.getHours() + d.getMinutes() / 60;
};
const jitter = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

export function homeGeometry(a: Analysis, w: number, h: number) {
  const wide = w >= 860;
  const R = wide ? Math.min(h / 2 - 34, w * 0.31) : Math.min(w / 2 - 26, h / 2 - 26);
  const cx = wide ? w - R - 46 : w / 2;
  const cy = h / 2;
  const y0 = yearFrac(a.from);
  const turns = Math.max(0.4, yearFrac(a.to) - y0);
  const r0 = R * 0.24;
  const ring = (R - r0) / (turns + 0.86);
  return { cx, cy, R, r0, ring, y0, turns, radius: (t: number, hr: number) => r0 + (yearFrac(t) - y0 + (hr / 24) * 0.86) * ring };
}

/** The empty groove between the turns, as an SVG path. */
export function groovePath(a: Analysis, w: number, h: number) {
  const g = homeGeometry(a, w, h);
  const steps = Math.ceil(g.turns * 180);
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const y = (i / steps) * g.turns;
    const th = ((g.y0 + y) % 1) * 2 * Math.PI;
    const r = g.r0 + (y - 0.05) * g.ring;
    d += `${i ? "L" : "M"}${(g.cx + Math.sin(th) * r).toFixed(1)} ${(g.cy - Math.cos(th) * r).toFixed(1)}`;
  }
  return d;
}

export function plotBox(view: View, w: number, h: number) {
  const names = view === "obsessions" || view === "loyalty";
  const l = names ? Math.min(210, w * 0.36) : 46;
  return { l, r: w - 10, t: 26, b: h - 26 };
}

export const timeScale = (a: Analysis, l: number, r: number) => (t: number) => l + ((t - a.from) / (a.to - a.from)) * (r - l);
export const obsessionRows = (h: number) => (h < 400 ? 6 : 8);
export const loyaltyRows = (h: number) => Math.floor((h - 52) / 13);

export function layout(view: View, d: Dataset, a: Analysis, w: number, h: number, hi: Highlight): Marks {
  const n = a.rows.length;
  const m: Marks = { n, x: new Float32Array(n), y: new Float32Array(n), rot: new Float32Array(n), len: new Float32Array(n), color: new Uint8Array(n * 4) };
  const box = plotBox(view, w, h);
  const g = homeGeometry(a, w, h);
  const X = timeScale(a, box.l, box.r);
  const eraN = a.eras?.length ?? 1;
  const eraRgb = Array.from({ length: eraN }, (_, i) => rgb(eraColor(i, eraN)));
  const kindRgb = [0, 1, 2, 3, 4].map((i) => rgb(kindColor(i)));
  const accent = rgb(ACCENT);
  // Fewer marks can be stronger; a dense history needs lighter ones.
  const base = Math.max(70, Math.min(210, 210 - 45 * Math.log10(Math.max(1, n / 2500))));

  const obsRow = new Map(a.obsessions.slice(0, obsessionRows(h)).map((o, i) => [o.track, i]));
  const obsStep = (box.b - box.t) / Math.max(1, Math.min(obsRow.size, obsessionRows(h)));
  const loyal = a.loyalty?.spells.slice(0, loyaltyRows(h)) ?? [];
  const loyRow = new Map(loyal.map((s, i) => [s.artist, i]));
  const loyStep = (box.b - box.t) / Math.max(1, loyal.length);
  const maxDays = Math.max(1, ...loyal.map((s) => s.days));

  for (let i = 0; i < n; i++) {
    const r = a.rows[i];
    const t = d.start[r];
    const track = d.track[r];
    const artist = d.tracks[track].artist;
    const hr = hourOf(t);
    let c = a.rowEra[i] === 255 ? accent : eraRgb[a.rowEra[i]];
    let alpha = base;
    let len = 4;
    if (view === "home" || view === "method") {
      // A day is a few pixels wide on the rim; spreading its plays across that width shows how many there were.
      const th = ((yearFrac(t) % 1) + (jitter(i) - 0.5) / 365) * 2 * Math.PI;
      const rr = g.radius(t, hr);
      m.x[i] = g.cx + Math.sin(th) * rr;
      m.y[i] = g.cy - Math.cos(th) * rr;
      m.rot[i] = th;
      len = Math.max(2.2, Math.min(4, g.ring * 0.065));
      if (view === "method") alpha = 0;
    } else if (view === "eras") {
      m.x[i] = X(t);
      m.y[i] = box.t + (hr / 24) * (box.b - box.t);
    } else if (view === "obsessions") {
      const row = obsRow.get(track);
      m.x[i] = X(t);
      if (row === undefined) {
        m.y[i] = box.b;
        alpha = 0;
      } else {
        const o = a.obsessions[row];
        const peak = t >= o.peakFrom && t < o.peakFrom + 28 * DAY;
        m.y[i] = box.t + (row + 0.5) * obsStep;
        len = Math.min(34, obsStep * 0.62);
        c = peak ? accent : INK;
        alpha = peak ? 190 : 120;
      }
    } else if (view === "loyalty") {
      const row = loyRow.get(artist);
      const s = row === undefined ? null : loyal[row];
      if (!s || t < s.from || t > s.last) {
        m.x[i] = box.l;
        m.y[i] = s ? box.t + (row! + 0.5) * loyStep : box.b;
        alpha = 0;
      } else {
        m.x[i] = box.l + ((t - s.from) / DAY / maxDays) * (box.r - box.l);
        m.y[i] = box.t + (row! + 0.5) * loyStep;
        len = loyStep * 0.6;
        c = s.ended ? INK : accent;
        alpha = 120;
      }
    } else {
      const wd = (new Date(t).getDay() + 6) % 7;
      const col = (box.r - box.l) / 7;
      m.x[i] = box.l + (wd + 0.06 + 0.88 * jitter(i)) * col;
      m.y[i] = box.t + (hr / 24) * (box.b - box.t);
      const k = a.rowKind[i];
      c = k === 255 ? INK : kindRgb[k];
      if (k === 255) alpha *= 0.4;
    }
    if (hi && alpha > 0) {
      const on = hi.type === "artist" ? hi.id === artist : hi.id === track;
      alpha = on ? 255 : alpha * 0.1;
      if (on) len *= 1.5;
    }
    m.len[i] = len;
    m.color[i * 4] = c[0];
    m.color[i * 4 + 1] = c[1];
    m.color[i * 4 + 2] = c[2];
    m.color[i * 4 + 3] = alpha;
  }
  return m;
}

/** Plain 2D drawing of the same marks: the saved image, and the fallback when WebGL is missing. */
export function paint(ctx: CanvasRenderingContext2D, m: Marks, width = 1.4) {
  for (let i = 0; i < m.n; i++) {
    const a = m.color[i * 4 + 3];
    if (!a) continue;
    const dx = Math.sin(m.rot[i]) * m.len[i] * 0.5;
    const dy = -Math.cos(m.rot[i]) * m.len[i] * 0.5;
    ctx.strokeStyle = `rgba(${m.color[i * 4]},${m.color[i * 4 + 1]},${m.color[i * 4 + 2]},${a / 255})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(m.x[i] - dx, m.y[i] - dy);
    ctx.lineTo(m.x[i] + dx, m.y[i] + dy);
    ctx.stroke();
  }
}
