import { DAY, type Dataset, type Era } from "../types";
import { dayStart, localDay, median } from "./util";

const TOP = 40; // artists tracked one by one; the rest share one bucket
const MIN_BIN_PLAYS = 15; // quiet weeks are merged until a bin holds this many plays
const MIN_ERA_BINS = 6;
const PENALTY = 2;
export const MIN_WEEKS = 26;
export const MIN_PLAYS = 500;

/**
 * Splits the history where the artist mix changes.
 * Each week is a point: square roots of artist shares, so straight-line distance is Hellinger distance.
 * Optimal partitioning then finds the cuts with the lowest within-era spread plus a price per cut.
 */
export function findEras(d: Dataset, rows: Uint32Array): Era[] | null {
  const n = rows.length;
  if (n < MIN_PLAYS) return null;
  const day0 = localDay(d.start[rows[0]]);
  const weekOf = new Int32Array(n);
  for (let i = 0; i < n; i++) weekOf[i] = Math.floor((localDay(d.start[rows[i]]) - day0) / 7);
  if (weekOf[n - 1] + 1 < MIN_WEEKS) return null;

  const artistOf = (i: number) => d.tracks[d.track[rows[i]]].artist;
  const totals = new Float64Array(d.artists.length);
  for (let i = 0; i < n; i++) totals[artistOf(i)]++;
  const ranked = [...totals.keys()].filter((a) => totals[a] > 0).sort((a, b) => totals[b] - totals[a]);
  const top = ranked.slice(0, TOP);
  const slot = new Int32Array(d.artists.length).fill(top.length);
  top.forEach((a, k) => (slot[a] = k));
  const K = top.length + 1;

  // Bins of one or more whole weeks: [first row, one past last row)
  const bins: { a: number; b: number; week: number }[] = [];
  let a = 0;
  for (let i = 1; i <= n; i++) {
    const weekEnds = i === n || weekOf[i] !== weekOf[i - 1];
    if (weekEnds && (i - a >= MIN_BIN_PLAYS || i === n)) {
      if (i === n && i - a < MIN_BIN_PLAYS && bins.length) bins[bins.length - 1].b = i;
      else bins.push({ a, b: i, week: weekOf[a] });
      a = i;
    }
  }
  const W = bins.length;
  if (W < MIN_ERA_BINS * 2) return null;

  const x = bins.map(({ a, b }) => {
    const v = new Float64Array(K);
    for (let i = a; i < b; i++) v[slot[artistOf(i)]]++;
    for (let k = 0; k < K; k++) v[k] = Math.sqrt(v[k] / (b - a));
    return v;
  });

  const steps: number[] = [];
  for (let w = 1; w < W; w++) {
    let s = 0;
    for (let k = 0; k < K; k++) s += (x[w][k] - x[w - 1][k]) ** 2;
    steps.push(s);
  }
  const noise = median(steps) / 2;
  const price = PENALTY * noise * Math.log(W);

  // Prefix sums make the cost of any segment O(K). Every x has squared length 1.
  const P = [new Float64Array(K)];
  for (let w = 0; w < W; w++) {
    const p = P[w].slice();
    for (let k = 0; k < K; k++) p[k] += x[w][k];
    P.push(p);
  }
  const cost = (i: number, j: number) => {
    let s = 0;
    for (let k = 0; k < K; k++) s += (P[j][k] - P[i][k]) ** 2;
    return j - i - s / (j - i);
  };
  const best = new Float64Array(W + 1).fill(Infinity);
  const cut = new Int32Array(W + 1);
  best[0] = 0;
  for (let j = MIN_ERA_BINS; j <= W; j++) {
    for (let i = 0; i <= j - MIN_ERA_BINS; i++) {
      if (best[i] === Infinity) continue;
      const c = best[i] + cost(i, j) + (i > 0 ? price : 0);
      if (c < best[j]) {
        best[j] = c;
        cut[j] = i;
      }
    }
  }
  const segs: [number, number][] = [];
  for (let j = W; j > 0; j = cut[j]) segs.unshift([cut[j], j]);

  const mix = (r0: number, r1: number) => {
    const c = new Map<number, number>();
    for (let i = r0; i < r1; i++) c.set(artistOf(i), (c.get(artistOf(i)) ?? 0) + 1);
    return c;
  };
  let prev: { c: Map<number, number>; n: number } | null = null;
  return segs.map(([i, j], s) => {
    const r0 = bins[i].a;
    const r1 = bins[j - 1].b;
    const m = r1 - r0;
    const c = mix(r0, r1);
    let ms = 0;
    for (let r = r0; r < r1; r++) ms += d.ms[rows[r]];
    const signature = [...c]
      .map(([artist, k]) => ({ artist, share: k / m, elsewhere: n > m ? (totals[artist] - k) / (n - m) : 0 }))
      .sort((p, q) => q.share * Math.log(q.share / (q.elsewhere + 0.002)) - p.share * Math.log(p.share / (p.elsewhere + 0.002)))
      .slice(0, 6);
    let shift: number | null = null;
    if (prev) {
      let bc = 0;
      for (const [artist, k] of c) bc += Math.sqrt((k / m) * ((prev.c.get(artist) ?? 0) / prev.n));
      shift = Math.sqrt(Math.max(0, 1 - bc));
    }
    prev = { c, n: m };
    return {
      from: s === 0 ? d.start[rows[0]] : dayStart(day0 + bins[i].week * 7),
      to: s === segs.length - 1 ? d.start[rows[n - 1]] + DAY : dayStart(day0 + bins[j].week * 7),
      plays: m,
      hours: ms / 3_600_000,
      signature,
      shift,
    };
  });
}
