/** One row per stream, stored as columns so 100k+ plays stay cheap to move between threads. */
export interface Dataset {
  source: "sample" | "file";
  /** Start time of each stream, epoch ms, ascending */
  start: Float64Array;
  /** Milliseconds played */
  ms: Uint32Array;
  /** Index into tracks */
  track: Uint32Array;
  /** Bit 1: skipped. Bit 2: shuffle was on. */
  flags: Uint8Array;
  tracks: { name: string; artist: number }[];
  artists: string[];
  cleaning: { rows: number; notMusic: number; duplicates: number; short: number };
}

export const SKIPPED = 1;
export const SHUFFLED = 2;
/** A stream counts as a play from 30 seconds on. */
export const MIN_PLAY_MS = 30_000;
export const DAY = 86_400_000;

export interface Era {
  /** Epoch ms, [from, to) */
  from: number;
  to: number;
  plays: number;
  hours: number;
  /** Artists over-represented in this era compared with the rest of the history */
  signature: { artist: number; share: number; elsewhere: number }[];
  /** Hellinger distance to the previous era, 0 (same) to 1 (nothing in common) */
  shift: number | null;
}

export interface Obsession {
  track: number;
  total: number;
  /** Plays inside the busiest 28 days */
  peakPlays: number;
  peakFrom: number;
  /** Days from the end of the peak until plays fell below a quarter of the peak rate; null if still going */
  cooldownDays: number | null;
}

export interface LoyaltySpell {
  artist: number;
  from: number;
  last: number;
  days: number;
  /** false when the artist is still in rotation at the end of the data */
  ended: boolean;
  plays: number;
}

export interface Loyalty {
  spells: LoyaltySpell[];
  curve: { day: number; s: number; lo: number; hi: number; atRisk: number }[];
  medianDays: number | null;
}

export interface SessionKind {
  name: string;
  sessions: number;
  share: number;
  medianMinutes: number;
  tracks: number;
  skipRate: number;
  variety: number;
  shuffle: number;
  peakHour: number;
}

export interface Rhythm {
  sessions: number;
  kinds: SessionKind[];
  silhouette: number;
  /** Minutes, [weekday Monday = 0][hour] */
  grid: number[][];
}

export interface Analysis {
  from: number;
  to: number;
  plays: number;
  hours: number;
  tracks: number;
  artists: number;
  skipRate: number;
  eras: Era[] | null;
  obsessions: Obsession[];
  loyalty: Loyalty | null;
  rhythm: Rhythm | null;
  /** Row numbers of counted plays inside the range */
  rows: Uint32Array;
  /** Per entry of rows: era index, session kind (255 = none) */
  rowEra: Uint8Array;
  rowKind: Uint8Array;
  tookMs: number;
}
