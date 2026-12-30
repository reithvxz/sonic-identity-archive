"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { forgetHistory, keepHistory, keptHistory } from "@/lib/keep";
import type { Highlight } from "@/lib/layouts";
import type { Analysis, Dataset } from "@/lib/types";
import type { FromWorker, ToWorker } from "@/lib/worker";

interface History {
  data: Dataset | null;
  analysis: Analysis | null;
  busy: boolean;
  focus: Highlight;
  setFocus: (f: Highlight) => void;
  setRange: (from: number, to: number) => void;
  resetRange: () => void;
  loadFiles: (files: File[], keep: boolean) => Promise<string | null>;
  forget: () => void;
  /** "Your" or "This listener's" at the start of a sentence, and the matching pronoun */
  who: { s: string; pron: "you" | "they"; poss: "your" | "their" };
}

const Ctx = createContext<History | null>(null);
export const useHistory = () => useContext(Ctx)!;

// Omit that keeps the union's members apart
type Request = ToWorker extends infer T ? (T extends ToWorker ? Omit<T, "id"> : never) : never;

export function HistoryProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Dataset | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState(true);
  const [focus, setFocus] = useState<Highlight>(null);
  const worker = useRef<Worker | null>(null);
  const last = useRef(0);
  const waiting = useRef(new Map<number, (m: FromWorker) => void>());

  const ask = useCallback((m: Request) => {
    const id = ++last.current;
    setBusy(true);
    return new Promise<FromWorker>((done) => {
      waiting.current.set(id, done);
      worker.current?.postMessage({ ...m, id });
    }).then((r) => {
      if (id === last.current) {
        setBusy(false);
        if (r.data) {
          setData(r.data);
          setFocus(null);
        }
        if (r.analysis) setAnalysis(r.analysis);
      }
      return r;
    });
  }, []);

  useEffect(() => {
    const w = new Worker(new URL("../lib/worker.ts", import.meta.url));
    const pending = waiting.current;
    w.onmessage = (e: MessageEvent<FromWorker>) => {
      pending.get(e.data.id)?.(e.data);
      pending.delete(e.data.id);
    };
    worker.current = w;
    keptHistory().then((mine) => {
      if (worker.current === w) ask(mine ? { type: "restore", data: mine } : { type: "sample" });
    });
    return () => {
      w.terminate();
      worker.current = null;
      pending.clear();
    };
  }, [ask]);

  const loadFiles = useCallback(
    async (files: File[], keep: boolean) => {
      const read = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
      const r = await ask({ type: "files", files: read });
      if (r.data) await (keep ? keepHistory(r.data) : forgetHistory());
      return r.error ?? null;
    },
    [ask],
  );

  const value = useMemo<History>(
    () => ({
      data,
      analysis,
      busy,
      focus,
      setFocus,
      setRange: (from, to) => void ask({ type: "range", from, to }),
      resetRange: () => {
        if (data) void ask({ type: "range", from: data.start[0], to: data.start[data.start.length - 1] + 86_400_000 });
      },
      loadFiles,
      forget: () => {
        void forgetHistory();
        void ask({ type: "sample" });
      },
      who: data?.source === "file" ? { s: "Your", pron: "you", poss: "your" } : { s: "This listener's", pron: "they", poss: "their" },
    }),
    [data, analysis, busy, focus, ask, loadFiles],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
