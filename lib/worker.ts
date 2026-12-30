import { analyse } from "./analysis";
import { ReadError, parseFiles } from "./parse";
import { makeSample } from "./sample";
import type { Analysis, Dataset } from "./types";

export type ToWorker =
  | { id: number; type: "sample" }
  | { id: number; type: "files"; files: { name: string; bytes: Uint8Array }[] }
  | { id: number; type: "restore"; data: Dataset }
  | { id: number; type: "range"; from: number; to: number };
export type FromWorker = { id: number; data?: Dataset; analysis?: Analysis; error?: string };

let data: Dataset | null = null;
const post = (m: FromWorker) => (self as unknown as Worker).postMessage(m);

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  try {
    if (m.type === "range") {
      if (data) post({ id: m.id, analysis: analyse(data, m.from, m.to) });
      return;
    }
    const next = m.type === "sample" ? makeSample() : m.type === "restore" ? m.data : parseFiles(m.files);
    const analysis = analyse(next);
    if (!analysis.plays) throw new ReadError("The file was read, but no song in it was played for 30 seconds or more.");
    data = next;
    post({ id: m.id, data, analysis });
  } catch (err) {
    post({ id: m.id, error: err instanceof ReadError ? err.message : "Something went wrong while reading that file. Try the zip exactly as Spotify sent it." });
  }
};
