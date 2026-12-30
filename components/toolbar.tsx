"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { month } from "@/lib/format";
import { MIN_PLAY_MS } from "@/lib/types";
import { useHistory } from "./history";

/** Month index helpers in local time */
const idx = (t: number) => {
  const d = new Date(t);
  return d.getFullYear() * 12 + d.getMonth();
};
const at = (i: number) => new Date(Math.floor(i / 12), i % 12, 1).getTime();

export function RangePicker() {
  const { data, analysis, setRange, resetRange } = useHistory();
  const months = useMemo(() => {
    if (!data) return null;
    const a = idx(data.start[0]);
    const bars = new Array(idx(data.start[data.start.length - 1]) - a + 1).fill(0);
    for (let i = 0; i < data.start.length; i++) if (data.ms[i] >= MIN_PLAY_MS) bars[idx(data.start[i]) - a]++;
    return { a, bars, max: Math.max(...bars) };
  }, [data]);
  const [sel, setSel] = useState<[number, number]>([0, 0]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Follow changes made elsewhere ("Look only at this era", reset, a new file).
  useEffect(() => {
    if (!months || !analysis) return;
    const last = months.bars.length - 1;
    const lo = Math.max(0, Math.min(last, idx(analysis.from) - months.a));
    setSel([lo, Math.max(lo, Math.min(last, idx(analysis.to - 86_400_001) - months.a))]);
  }, [months, analysis]);

  if (!months || months.bars.length < 2) return <div className="range" />;
  const last = months.bars.length - 1;
  const full = sel[0] === 0 && sel[1] === last;
  const move = (which: 0 | 1, v: number) => {
    const next: [number, number] = which === 0 ? [Math.min(v, sel[1]), sel[1]] : [sel[0], Math.max(v, sel[0])];
    setSel(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (next[0] === 0 && next[1] === last) resetRange();
      else setRange(at(months.a + next[0]), at(months.a + next[1] + 1));
    }, 220);
  };
  return (
    <div className="range">
      <div className="range-track">
        <svg viewBox={`0 0 ${months.bars.length} 1`} preserveAspectRatio="none" aria-hidden="true">
          {months.bars.map((v, i) => (
            <rect key={i} x={i + 0.12} width={0.76} y={1 - v / months.max} height={v / months.max} className={i >= sel[0] && i <= sel[1] ? "on" : ""} />
          ))}
        </svg>
        <input type="range" aria-label="From" aria-valuetext={month(at(months.a + sel[0]))} min={0} max={last} value={sel[0]} onChange={(e) => move(0, +e.target.value)} />
        <input type="range" aria-label="To" aria-valuetext={month(at(months.a + sel[1]))} min={0} max={last} value={sel[1]} onChange={(e) => move(1, +e.target.value)} />
      </div>
      <p>
        {month(at(months.a + sel[0]))} to {month(at(months.a + sel[1]))}
        {!full && (
          <button type="button" className="link" onClick={resetRange}>
            Show everything
          </button>
        )}
      </p>
    </div>
  );
}

export function Search() {
  const { data, analysis, setFocus } = useHistory();
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const id = useId();
  const counts = useMemo(() => {
    if (!data || !analysis) return null;
    const artist = new Uint32Array(data.artists.length);
    const track = new Uint32Array(data.tracks.length);
    for (const r of analysis.rows) {
      track[data.track[r]]++;
      artist[data.tracks[data.track[r]].artist]++;
    }
    return { artist, track };
  }, [data, analysis]);
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!data || !counts || s.length < 2) return [];
    const list: { type: "artist" | "track"; id: number; name: string; sub: string; n: number }[] = [];
    data.artists.forEach((name, i) => counts.artist[i] && name.toLowerCase().includes(s) && list.push({ type: "artist", id: i, name, sub: "Artist", n: counts.artist[i] }));
    data.tracks.forEach((t, i) => counts.track[i] && t.name.toLowerCase().includes(s) && list.push({ type: "track", id: i, name: t.name, sub: data.artists[t.artist], n: counts.track[i] }));
    return list.sort((a, b) => b.n - a.n).slice(0, 7);
  }, [q, data, counts]);
  const choose = (i: number) => {
    const h = hits[i];
    if (!h) return;
    setFocus({ type: h.type, id: h.id });
    setQ("");
  };
  return (
    <div className="search">
      <input
        type="search"
        placeholder="Find an artist or song"
        aria-label="Find an artist or song"
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls={id}
        aria-activedescendant={hits.length ? `${id}-${cursor}` : undefined}
        autoComplete="off"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setCursor(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setCursor((c) => (c + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % Math.max(1, hits.length));
          } else if (e.key === "Enter") choose(cursor);
          else if (e.key === "Escape") setQ("");
        }}
      />
      {q.trim().length >= 2 && (
        <ul id={id} role="listbox" aria-label="Results">
          {hits.map((h, i) => (
            <li key={h.type + h.id} id={`${id}-${i}`} role="option" aria-selected={i === cursor} onPointerEnter={() => setCursor(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => choose(i)}>
              <strong>{h.name}</strong>
              <span>{h.sub}</span>
            </li>
          ))}
          {!hits.length && <li className="none">Nothing by that name in this range</li>}
        </ul>
      )}
    </div>
  );
}
