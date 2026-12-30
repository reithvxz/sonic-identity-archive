import { strFromU8, unzipSync } from "fflate";
import { SHUFFLED, SKIPPED, MIN_PLAY_MS, type Dataset } from "./types";

export class ReadError extends Error {}

type Row = Record<string, unknown>;

/** Collects rows, then sorts, de-duplicates and packs them into columns. */
export class Builder {
  private rows: { start: number; ms: number; track: number; flags: number }[] = [];
  private trackIds = new Map<string, number>();
  private artistIds = new Map<string, number>();
  private tracks: Dataset["tracks"] = [];
  private artists: string[] = [];
  total = 0;
  notMusic = 0;

  add(start: number, ms: number, artist: string, name: string, flags: number) {
    let a = this.artistIds.get(artist);
    if (a === undefined) {
      a = this.artists.push(artist) - 1;
      this.artistIds.set(artist, a);
    }
    const key = a + "\u0000" + name;
    let t = this.trackIds.get(key);
    if (t === undefined) {
      t = this.tracks.push({ name, artist: a }) - 1;
      this.trackIds.set(key, t);
    }
    this.rows.push({ start, ms, track: t, flags });
  }

  finish(source: Dataset["source"]): Dataset {
    const sorted = this.rows.sort((x, y) => x.start - y.start || x.track - y.track);
    const rows = sorted.filter((r, i) => {
      const p = sorted[i - 1];
      return !p || p.start !== r.start || p.track !== r.track || p.ms !== r.ms;
    });
    const n = rows.length;
    const d: Dataset = {
      source,
      start: new Float64Array(n),
      ms: new Uint32Array(n),
      track: new Uint32Array(n),
      flags: new Uint8Array(n),
      tracks: this.tracks,
      artists: this.artists,
      cleaning: { rows: this.total, notMusic: this.notMusic, duplicates: sorted.length - n, short: 0 },
    };
    rows.forEach((r, i) => {
      d.start[i] = r.start;
      d.ms[i] = r.ms;
      d.track[i] = r.track;
      d.flags[i] = r.flags;
      if (r.ms < MIN_PLAY_MS) d.cleaning.short++;
    });
    return d;
  }
}

const str = (v: unknown) => (typeof v === "string" && v ? v : null);

/**
 * Reads only the fields the analysis needs. IP address, country, username and
 * user agent are in Spotify's file too; they are never copied out of it.
 */
function addRow(b: Builder, r: Row): boolean {
  if ("ts" in r && "ms_played" in r) {
    b.total++;
    const name = str(r.master_metadata_track_name);
    const artist = str(r.master_metadata_album_artist_name);
    const end = Date.parse(String(r.ts));
    const ms = Math.max(0, Number(r.ms_played));
    if (!name || !artist || !Number.isFinite(end) || !Number.isFinite(ms)) {
      b.notMusic++;
      return true;
    }
    const skipped = r.skipped === true || r.reason_end === "fwdbtn";
    b.add(end - ms, ms, artist, name, (skipped ? SKIPPED : 0) | (r.shuffle === true ? SHUFFLED : 0));
    return true;
  }
  // The one-year file from the "Account data" package: "2026-01-31 22:15", UTC.
  if ("endTime" in r && "msPlayed" in r) {
    b.total++;
    const name = str(r.trackName);
    const artist = str(r.artistName);
    const end = Date.parse(String(r.endTime).replace(" ", "T") + ":00Z");
    const ms = Math.max(0, Number(r.msPlayed));
    if (!name || !artist || !Number.isFinite(end) || !Number.isFinite(ms)) {
      b.notMusic++;
      return true;
    }
    b.add(end - ms, ms, artist, name, 0);
    return true;
  }
  return false;
}

export function parseFiles(files: { name: string; bytes: Uint8Array }[]): Dataset {
  const texts: { name: string; text: string }[] = [];
  for (const f of files) {
    if (f.bytes[0] === 0x50 && f.bytes[1] === 0x4b) {
      let entries: Record<string, Uint8Array>;
      try {
        entries = unzipSync(f.bytes, { filter: (e) => /\.json$/i.test(e.name) && /stream|endsong/i.test(e.name) });
      } catch {
        throw new ReadError(`${f.name} could not be unzipped. Download it from Spotify again, or unzip it and add the JSON files.`);
      }
      for (const [name, bytes] of Object.entries(entries)) texts.push({ name, text: strFromU8(bytes) });
    } else {
      texts.push({ name: f.name, text: strFromU8(f.bytes) });
    }
  }
  if (!texts.length) {
    throw new ReadError("There is no streaming history in that zip. Look for files named Streaming_History_Audio_….json.");
  }

  const b = new Builder();
  let recognised = 0;
  for (const { name, text } of texts) {
    let json: unknown;
    try {
      json = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch {
      throw new ReadError(`${name} is not valid JSON. Add the files exactly as Spotify sent them.`);
    }
    if (!Array.isArray(json)) continue;
    for (const r of json) if (r && typeof r === "object" && addRow(b, r as Row)) recognised++;
  }
  if (!recognised) {
    throw new ReadError("That file has no streaming history in it. Look for Streaming_History_Audio_….json or StreamingHistory_music_….json.");
  }
  const d = b.finish("file");
  if (d.start.length === 0) throw new ReadError("The file was read, but it only holds podcasts or videos. This site needs music plays.");
  return d;
}
