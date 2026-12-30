import { DAY, type Dataset, type Loyalty, type LoyaltySpell } from "../types";

export const ENTER_PLAYS = 5;
export const ENTER_DAYS = 30;
export const LEAVE_DAYS = 90;
export const MIN_ARTISTS = 20;

/** Kaplan-Meier estimate of how long an artist stays in rotation. Artists still playing count as "at least this long". */
export function kaplanMeier(obs: { days: number; ended: boolean }[]) {
  const sorted = [...obs].sort((a, b) => a.days - b.days);
  const curve: Loyalty["curve"] = [{ day: 0, s: 1, lo: 1, hi: 1, atRisk: sorted.length }];
  let s = 1;
  let v = 0;
  let i = 0;
  while (i < sorted.length) {
    const day = sorted[i].days;
    const atRisk = sorted.length - i;
    let ended = 0;
    while (i < sorted.length && sorted[i].days === day) {
      if (sorted[i].ended) ended++;
      i++;
    }
    if (!ended) continue;
    s *= 1 - ended / atRisk;
    let lo = 0;
    let hi = 0;
    if (atRisk > ended) {
      // 95% interval on the log(-log) scale, with Greenwood's variance
      v += ended / (atRisk * (atRisk - ended));
      const w = (1.96 * Math.sqrt(v)) / Math.log(s);
      lo = s ** Math.exp(-w);
      hi = s ** Math.exp(w);
      if (lo > hi) [lo, hi] = [hi, lo];
    }
    curve.push({ day, s, lo, hi, atRisk });
  }
  return { curve, medianDays: curve.find((p) => p.s <= 0.5)?.day ?? null };
}

export function measureLoyalty(d: Dataset, rows: Uint32Array): Loyalty | null {
  if (!rows.length) return null;
  const times = new Map<number, number[]>();
  for (const r of rows) {
    const a = d.tracks[d.track[r]].artist;
    const list = times.get(a);
    if (list) list.push(d.start[r]);
    else times.set(a, [d.start[r]]);
  }
  const end = d.start[rows[rows.length - 1]];
  const spells: LoyaltySpell[] = [];
  for (const [artist, t] of times) {
    let i = 0;
    while (i + ENTER_PLAYS <= t.length && t[i + ENTER_PLAYS - 1] - t[i] > ENTER_DAYS * DAY) i++;
    if (i + ENTER_PLAYS > t.length) continue;
    let j = i;
    while (j + 1 < t.length && t[j + 1] - t[j] <= LEAVE_DAYS * DAY) j++;
    spells.push({
      artist,
      from: t[i],
      last: t[j],
      days: Math.max(1, Math.round((t[j] - t[i]) / DAY)),
      ended: end - t[j] > LEAVE_DAYS * DAY,
      plays: j - i + 1,
    });
  }
  if (spells.length < MIN_ARTISTS) return null;
  spells.sort((a, b) => b.days - a.days);
  return { spells, ...kaplanMeier(spells) };
}
