import { mulberry32 } from "./analysis/util";
import { Builder } from "./parse";
import { DAY, SHUFFLED, SKIPPED, type Dataset } from "./types";

const FIRST = ["Paper", "Slow", "Glass", "Velvet", "Northern", "Quiet", "Copper", "Salt", "Night", "Marble", "Lucky", "Hollow", "Amber", "Second", "Borrowed"];
const LAST = ["Harbour", "Machines", "Avenue", "Orchard", "Signals", "Cinema", "Weather", "Tigers"];
const A = ["Leaving", "Golden", "After", "Under", "Before", "Small", "Falling", "Almost", "Tomorrow's", "Silver"];
const B = ["Rain", "Motel", "Hours", "Windows", "Again", "Satellite", "Summer", "Rooms", "Letters", "Static", "Ferry", "Lights"];

/** Weeks where the sample's taste really changes. The tests check that findEras() recovers them. */
export const PLANTED_WEEKS = [34, 78, 121, 170];
export const SAMPLE_START = new Date(2023, 0, 2).getTime();
const WEEKS = 208;

/** Four years of invented listening by an invented person. Every artist and song name is made up. */
export function makeSample(scale = 1, seed = 20230102, planted = PLANTED_WEEKS): Dataset {
  const rand = mulberry32(seed);
  const int = (n: number) => Math.floor(rand() * n);
  const names: string[] = [];
  for (const f of FIRST) for (const l of LAST) names.push(`${f} ${l}`);
  for (let i = names.length - 1; i > 0; i--) {
    const j = int(i + 1);
    [names[i], names[j]] = [names[j], names[i]];
  }
  const songs = names.map(() => {
    const s = new Set<string>();
    while (s.size < 14) s.add(`${A[int(A.length)]} ${B[int(B.length)]}`);
    return [...s];
  });

  const edges = [0, ...planted, WEEKS];
  const eraCount = edges.length - 1;
  // A few artists stay for good; each era adds its own set, some of which linger into the next.
  const always = [0, 1, 2, 3];
  const weightsFor = (era: number) => {
    const w = new Map<number, number>();
    always.forEach((a, i) => w.set(a, 2.4 - i * 0.4));
    for (let k = 0; k < 20; k++) w.set(4 + era * 20 + k, 9 / (k + 1.6));
    if (era > 0) for (let k = 0; k < 20; k += 3) w.set(4 + (era - 1) * 20 + k, 0.7);
    return w;
  };
  const pick = (w: Map<number, number>) => {
    let total = 0;
    for (const v of w.values()) total += v;
    let r = rand() * total;
    for (const [a, v] of w) if ((r -= v) <= 0) return a;
    return 0;
  };

  const b = new Builder();
  for (let era = 0; era < eraCount; era++) {
    const base = weightsFor(era);
    const hooks = Array.from({ length: 2 }, () => ({
      artist: 4 + era * 20 + int(5),
      song: int(14),
      week: edges[era] + 3 + int(Math.max(1, edges[era + 1] - edges[era] - 12)),
    }));
    for (let week = edges[era]; week < edges[era + 1]; week++) {
      // Artists within an era come and go a little.
      const w = new Map([...base].map(([a, v]) => [a, v * (0.65 + 0.7 * rand())] as const));
      for (let day = 0; day < 7; day++) {
        const weekend = day >= 5;
        const plans = weekend
          ? [{ p: 0.75, h: 10.5, sd: 1.6, len: 16, skip: 0.1, shuffle: 0.15, focus: 0.35 }, { p: 0.5, h: 21, sd: 1.5, len: 13, skip: 0.12, shuffle: 0.2, focus: 0.5 }]
          : [{ p: 0.8, h: 7.2, sd: 0.4, len: 7, skip: 0.42, shuffle: 0.95, focus: 0 }, { p: 0.6, h: 13.5, sd: 1.3, len: 14, skip: 0.08, shuffle: 0.1, focus: 0.55 }, { p: 0.42, h: 22.4, sd: 0.9, len: 8, skip: 0.1, shuffle: 0.1, focus: 0.75 }];
        for (const plan of plans) {
          if (rand() > plan.p) continue;
          const gauss = Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
          let t = new Date(2023, 0, 2 + week * 7 + day).getTime() + (plan.h + gauss * plan.sd) * 3_600_000 + int(1000);
          const len = Math.max(3, Math.round(plan.len * scale * (0.5 + rand())));
          let artist = pick(w);
          for (let i = 0; i < len; i++) {
            if (rand() > plan.focus) artist = pick(w);
            // Skewed towards an artist's first few songs
            let song = Math.floor(14 * rand() ** 2.2);
            for (const h of hooks) {
              const age = week - h.week;
              const heat = age < 0 ? 0 : age < 4 ? 0.2 : 0.2 * Math.exp(-(age - 3) / 2.2);
              if (rand() < heat) {
                artist = h.artist;
                song = h.song;
              }
            }
            const skipped = rand() < plan.skip;
            const ms = skipped ? 3_000 + int(50_000) : 150_000 + int(120_000);
            b.total++;
            b.add(t, ms, names[artist], songs[artist][song], (skipped ? SKIPPED : 0) | (rand() < plan.shuffle ? SHUFFLED : 0));
            t += ms + int(3_000);
          }
        }
      }
    }
  }
  return b.finish("sample");
}

export const plantedDates = PLANTED_WEEKS.map((w) => SAMPLE_START + w * 7 * DAY);
