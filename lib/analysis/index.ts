import { DAY, MIN_PLAY_MS, SKIPPED, type Analysis, type Dataset } from "../types";
import { findEras } from "./eras";
import { measureLoyalty } from "./loyalty";
import { findObsessions } from "./obsessions";
import { measureRhythm } from "./rhythm";

export function analyse(d: Dataset, from = d.start[0], to = d.start[d.start.length - 1] + DAY): Analysis {
  const t0 = performance.now();
  const keep: number[] = [];
  const tracks = new Set<number>();
  const artists = new Set<number>();
  let ms = 0;
  let all = 0;
  let skipped = 0;
  for (let i = 0; i < d.start.length; i++) {
    if (d.start[i] < from || d.start[i] >= to) continue;
    all++;
    if (d.flags[i] & SKIPPED) skipped++;
    if (d.ms[i] < MIN_PLAY_MS) continue;
    keep.push(i);
    ms += d.ms[i];
    tracks.add(d.track[i]);
    artists.add(d.tracks[d.track[i]].artist);
  }
  const rows = Uint32Array.from(keep);
  const eras = findEras(d, rows);
  const { rhythm, kindOf } = measureRhythm(d, from, to);
  const rowEra = new Uint8Array(rows.length).fill(255);
  const rowKind = new Uint8Array(rows.length).fill(255);
  let e = 0;
  rows.forEach((r, i) => {
    if (eras) {
      while (e < eras.length - 1 && d.start[r] >= eras[e].to) e++;
      rowEra[i] = e;
    }
    rowKind[i] = kindOf.get(r) ?? 255;
  });
  return {
    from,
    to,
    plays: rows.length,
    hours: ms / 3_600_000,
    tracks: tracks.size,
    artists: artists.size,
    skipRate: all ? skipped / all : 0,
    eras,
    obsessions: findObsessions(d, rows),
    loyalty: measureLoyalty(d, rows),
    rhythm,
    rows,
    rowEra,
    rowKind,
    tookMs: performance.now() - t0,
  };
}
