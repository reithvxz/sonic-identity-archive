import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { analyse } from "../lib/analysis";
import { kaplanMeier } from "../lib/analysis/loyalty";
import { parseFiles } from "../lib/parse";
import { makeSample, plantedDates } from "../lib/sample";
import { DAY } from "../lib/types";

const json = (v: unknown) => strToU8(JSON.stringify(v));
const row = (o: object = {}) => ({
  ts: "2024-07-22T08:03:20Z",
  username: "someone",
  platform: "ios",
  ms_played: 200000,
  conn_country: "ID",
  ip_addr_decrypted: "203.0.113.9",
  master_metadata_track_name: "Song",
  master_metadata_album_artist_name: "Artist",
  reason_end: "trackdone",
  shuffle: true,
  skipped: false,
  ...o,
});

describe("eras", () => {
  it("recovers every planted change within two weeks, and nothing else, across seeds", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const a = analyse(makeSample(1, seed));
      const cuts = a.eras!.slice(1).map((e) => e.from);
      expect(cuts.length, `seed ${seed}`).toBe(plantedDates.length);
      cuts.forEach((c, i) => expect(Math.abs(c - plantedDates[i]) / DAY, `seed ${seed} cut ${i}`).toBeLessThanOrEqual(14));
    }
  });
  it("finds no change when taste never changed", () => {
    for (let seed = 1; seed <= 12; seed++) expect(analyse(makeSample(1, seed, [])).eras!.length, `seed ${seed}`).toBe(1);
  });
  it("declines when there is too little data", () => {
    const d = makeSample();
    const a = analyse(d, d.start[0], d.start[0] + 60 * DAY);
    expect(a.eras).toBeNull();
  });
});

describe("kaplanMeier", () => {
  it("matches a hand calculation", () => {
    // 6, 6, 6 end; 6 censored; 7 ends; 10 ends (n = 21 would be the textbook set; this is the short version)
    const { curve, medianDays } = kaplanMeier([
      { days: 6, ended: true },
      { days: 6, ended: true },
      { days: 6, ended: false },
      { days: 7, ended: true },
      { days: 10, ended: true },
    ]);
    expect(curve[1].s).toBeCloseTo(3 / 5);
    expect(curve[2].s).toBeCloseTo((3 / 5) * (1 / 2));
    expect(curve[3].s).toBe(0);
    expect(medianDays).toBe(7);
    for (const p of curve.slice(1, 3)) {
      expect(p.lo).toBeLessThan(p.s);
      expect(p.hi).toBeGreaterThan(p.s);
    }
  });
});

describe("parseFiles", () => {
  it("reads a zip, turns end times into start times and drops private fields", () => {
    const zip = zipSync({ "x/Streaming_History_Audio_2024.json": json([row(), row(), row({ master_metadata_track_name: null })]) });
    const d = parseFiles([{ name: "my.zip", bytes: zip }]);
    expect(d.start.length).toBe(1);
    expect(d.start[0]).toBe(Date.UTC(2024, 6, 22, 8, 0, 0));
    expect(d.cleaning).toMatchObject({ rows: 3, notMusic: 1, duplicates: 1 });
    expect(JSON.stringify(d)).not.toMatch(/203\.0|someone|"ID"/);
  });
  it("reads the one-year format too", () => {
    const d = parseFiles([{ name: "StreamingHistory_music_0.json", bytes: json([{ endTime: "2026-01-31 22:15", artistName: "A", trackName: "T", msPlayed: 60000 }]) }]);
    expect(d.start[0]).toBe(Date.UTC(2026, 0, 31, 22, 14));
  });
  it("explains files it cannot use", () => {
    expect(() => parseFiles([{ name: "a.json", bytes: strToU8("nope") }])).toThrow(/not valid JSON/);
    expect(() => parseFiles([{ name: "a.json", bytes: json([{ x: 1 }]) }])).toThrow(/no streaming history/);
    expect(() => parseFiles([{ name: "a.zip", bytes: zipSync({ "Playlist1.json": json([]) }) }])).toThrow(/no streaming history/);
  });
});

describe("speed", () => {
  it("handles 100,000 plays in under 5 seconds", () => {
    const d = makeSample(6);
    expect(d.start.length).toBeGreaterThan(100_000);
    const a = analyse(d);
    console.log(d.start.length, "rows in", Math.round(a.tookMs), "ms");
    expect(a.tookMs).toBeLessThan(5000);
  });
});
