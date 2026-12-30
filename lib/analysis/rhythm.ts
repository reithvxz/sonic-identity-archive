import { SHUFFLED, SKIPPED, MIN_PLAY_MS, type Dataset, type Rhythm, type SessionKind } from "../types";
import { median, mulberry32 } from "./util";

const GAP = 30 * 60_000;
export const MIN_SESSIONS = 60;

const dist = (a: number[], b: number[]) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return s;
};

export function kmeans(x: number[][], k: number, seed = 7, restarts = 6) {
  const rand = mulberry32(seed);
  let best = { inertia: Infinity, label: new Uint8Array(x.length), centers: [] as number[][] };
  for (let r = 0; r < restarts; r++) {
    // k-means++ start
    const centers = [x[Math.floor(rand() * x.length)]];
    while (centers.length < k) {
      const w = x.map((p) => Math.min(...centers.map((c) => dist(p, c))));
      let pick = rand() * w.reduce((a, b) => a + b, 0);
      let i = 0;
      while (i < x.length - 1 && (pick -= w[i]) > 0) i++;
      centers.push(x[i]);
    }
    const label = new Uint8Array(x.length);
    let inertia = Infinity;
    for (let it = 0; it < 60; it++) {
      let now = 0;
      for (let i = 0; i < x.length; i++) {
        let bd = Infinity;
        for (let c = 0; c < k; c++) {
          const dd = dist(x[i], centers[c]);
          if (dd < bd) {
            bd = dd;
            label[i] = c;
          }
        }
        now += bd;
      }
      for (let c = 0; c < k; c++) {
        const sum = new Array(x[0].length).fill(0);
        let m = 0;
        for (let i = 0; i < x.length; i++) {
          if (label[i] !== c) continue;
          m++;
          for (let f = 0; f < sum.length; f++) sum[f] += x[i][f];
        }
        if (m) centers[c] = sum.map((v) => v / m);
      }
      if (inertia - now < 1e-6 * now) break;
      inertia = now;
    }
    if (inertia < best.inertia) best = { inertia, label: label.slice(), centers };
  }
  return best;
}

/** Mean silhouette on an evenly spaced subset: near 1 = clear groups, near 0 = groups that blur together. */
function silhouette(x: number[][], label: Uint8Array, k: number) {
  const step = Math.max(1, Math.floor(x.length / 400));
  const idx: number[] = [];
  for (let i = 0; i < x.length; i += step) idx.push(i);
  let total = 0;
  let m = 0;
  for (const i of idx) {
    const sum = new Array(k).fill(0);
    const cnt = new Array(k).fill(0);
    for (const j of idx) {
      if (i === j) continue;
      sum[label[j]] += Math.sqrt(dist(x[i], x[j]));
      cnt[label[j]]++;
    }
    const own = label[i];
    if (!cnt[own]) continue;
    const a = sum[own] / cnt[own];
    const b = Math.min(...sum.map((s, c) => (c !== own && cnt[c] ? s / cnt[c] : Infinity)));
    if (b === Infinity) continue;
    total += (b - a) / Math.max(a, b);
    m++;
  }
  return m ? total / m : 0;
}

/** Average hour on a 24-hour circle, so 23:00 and 01:00 average to midnight. */
function circularHour(hours: number[]) {
  let s = 0;
  let c = 0;
  for (const h of hours) {
    s += Math.sin((h / 24) * 2 * Math.PI);
    c += Math.cos((h / 24) * 2 * Math.PI);
  }
  return ((Math.atan2(s, c) / (2 * Math.PI)) * 24 + 24) % 24;
}

const partOfDay = (h: number) => (h >= 5 && h < 11 ? "mornings" : h >= 11 && h < 17 ? "afternoons" : h >= 17 && h < 22 ? "evenings" : "late nights");

export function measureRhythm(d: Dataset, from: number, to: number): { rhythm: Rhythm | null; kindOf: Map<number, number> } {
  const kindOf = new Map<number, number>();
  const sessions: { a: number; b: number }[] = [];
  const grid = Array.from({ length: 7 }, () => new Array(24).fill(0));
  let first = 0;
  while (first < d.start.length && d.start[first] < from) first++;
  let end = first;
  while (end < d.start.length && d.start[end] < to) end++;
  let a = first;
  for (let i = first; i < end; i++) {
    const t = new Date(d.start[i]);
    grid[(t.getDay() + 6) % 7][t.getHours()] += d.ms[i] / 60_000;
    if (i + 1 === end || d.start[i + 1] - (d.start[i] + d.ms[i]) > GAP) {
      if (i - a + 1 >= 3) sessions.push({ a, b: i + 1 });
      a = i + 1;
    }
  }
  if (sessions.length < MIN_SESSIONS) return { rhythm: null, kindOf };

  const raw = sessions.map(({ a, b }) => {
    let ms = 0;
    let skip = 0;
    let shuf = 0;
    const artists = new Set<number>();
    for (let i = a; i < b; i++) {
      ms += d.ms[i];
      if (d.flags[i] & SKIPPED || d.ms[i] < MIN_PLAY_MS) skip++;
      if (d.flags[i] & SHUFFLED) shuf++;
      artists.add(d.tracks[d.track[i]].artist);
    }
    const m = b - a;
    const mid = new Date(d.start[a]);
    return { minutes: ms / 60_000, tracks: m, skip: skip / m, shuffle: shuf / m, variety: artists.size / m, hour: mid.getHours() + mid.getMinutes() / 60 };
  });
  const feats = raw.map((r) => [
    Math.log(r.minutes + 1),
    r.skip,
    r.shuffle,
    r.variety,
    Math.sin((r.hour / 24) * 2 * Math.PI),
    Math.cos((r.hour / 24) * 2 * Math.PI),
  ]);
  const F = feats[0].length;
  const mean = new Array(F).fill(0);
  const sd = new Array(F).fill(0);
  for (const f of feats) f.forEach((v, i) => (mean[i] += v / feats.length));
  for (const f of feats) f.forEach((v, i) => (sd[i] += (v - mean[i]) ** 2 / feats.length));
  const x = feats.map((f) => f.map((v, i) => (sd[i] > 1e-9 ? (v - mean[i]) / Math.sqrt(sd[i]) : 0)));

  let best = { k: 0, s: -1, label: new Uint8Array(0) };
  for (let k = 2; k <= 5; k++) {
    const r = kmeans(x, k);
    const s = silhouette(x, r.label, k);
    if (s > best.s) best = { k, s, label: r.label };
  }
  const order = Array.from({ length: best.k }, (_, c) => c).sort((p, q) => count(best.label, q) - count(best.label, p));
  const rank = new Uint8Array(best.k);
  order.forEach((c, i) => (rank[c] = i));

  const used = new Set<string>();
  const kinds: SessionKind[] = order.map((c) => {
    const mine = raw.filter((_, i) => best.label[i] === c);
    const z = (get: (r: (typeof raw)[number]) => number, i: number) =>
      (mine.reduce((s, r) => s + get(r), 0) / mine.length - mean[i]) / (Math.sqrt(sd[i]) || 1);
    const peakHour = circularHour(mine.map((r) => r.hour));
    const zl = (mine.reduce((s, r) => s + Math.log(r.minutes + 1), 0) / mine.length - mean[0]) / (Math.sqrt(sd[0]) || 1);
    const traits: [number, string][] = [
      [Math.abs(zl), zl > 0 ? "Long" : "Short"],
      [z((r) => r.skip, 1), "Skippy"],
      [z((r) => r.shuffle, 2), "Shuffled"],
      [-z((r) => r.shuffle, 2) * 0.9, "Hand-picked"],
      [-z((r) => r.variety, 3), "Few-artist"],
      [z((r) => r.variety, 3), "Mixed"],
    ];
    traits.sort((p, q) => q[0] - p[0]);
    let name = "";
    for (const [, trait] of traits) {
      name = `${trait} ${partOfDay(peakHour)}`;
      if (!used.has(name)) break;
    }
    used.add(name);
    return {
      name,
      sessions: mine.length,
      share: mine.length / raw.length,
      medianMinutes: median(mine.map((r) => r.minutes)),
      tracks: median(mine.map((r) => r.tracks)),
      skipRate: mine.reduce((s, r) => s + r.skip, 0) / mine.length,
      variety: mine.reduce((s, r) => s + r.variety, 0) / mine.length,
      shuffle: mine.reduce((s, r) => s + r.shuffle, 0) / mine.length,
      peakHour,
    };
  });
  sessions.forEach(({ a, b }, i) => {
    for (let r = a; r < b; r++) kindOf.set(r, rank[best.label[i]]);
  });
  return { rhythm: { sessions: sessions.length, kinds, silhouette: best.s, grid }, kindOf };
}

function count(l: Uint8Array, c: number) {
  let n = 0;
  for (const v of l) if (v === c) n++;
  return n;
}
