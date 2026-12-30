import { DAY, type Dataset, type Obsession } from "../types";

const WINDOW = 28 * DAY;
const MIN_PEAK = 12;

/** Tracks whose plays pile up in one 28-day window, and how fast each one wore off. */
export function findObsessions(d: Dataset, rows: Uint32Array, limit = 12): Obsession[] {
  const times = new Map<number, number[]>();
  for (const r of rows) {
    const list = times.get(d.track[r]);
    if (list) list.push(d.start[r]);
    else times.set(d.track[r], [d.start[r]]);
  }
  if (!rows.length) return [];
  const end = d.start[rows[rows.length - 1]];
  const out: (Obsession & { score: number })[] = [];
  for (const [track, t] of times) {
    if (t.length < MIN_PEAK) continue;
    let peak = 0;
    let at = 0;
    for (let i = 0, j = 0; j < t.length; j++) {
      while (t[j] - t[i] >= WINDOW) i++;
      if (j - i + 1 > peak) {
        peak = j - i + 1;
        at = i;
      }
    }
    if (peak < MIN_PEAK) continue;
    // Cooldown: first 28-day window after the peak holding under a quarter of the peak's plays.
    const peakEnd = t[at + peak - 1];
    let cooldown: number | null = null;
    for (let day = 0; peakEnd + day * DAY + WINDOW <= end; day++) {
      const from = peakEnd + day * DAY;
      const k = t.filter((x) => x > from && x <= from + WINDOW).length;
      if (k < peak / 4) {
        cooldown = day;
        break;
      }
    }
    out.push({ track, total: t.length, peakPlays: peak, peakFrom: t[at], cooldownDays: cooldown, score: (peak * peak) / t.length });
  }
  return out
    .sort((p, q) => q.score - p.score)
    .slice(0, limit)
    .map(({ score: _, ...o }) => o);
}
