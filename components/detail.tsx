"use client";

import { useEffect, useMemo } from "react";
import { day, month, num } from "@/lib/format";
import { useHistory } from "./history";

/** Side panel for the selected artist or song; the stage dims everything else while it is open. */
export function Detail({ side }: { side: "left" | "right" }) {
  const { data: d, analysis: a, focus, setFocus } = useHistory();
  useEffect(() => {
    if (!focus) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setFocus(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [focus, setFocus]);

  const info = useMemo(() => {
    if (!d || !a || !focus) return null;
    const mine: number[] = [];
    const songs = new Map<number, number>();
    let ms = 0;
    for (const r of a.rows) {
      const t = d.track[r];
      if (focus.type === "track" ? t !== focus.id : d.tracks[t].artist !== focus.id) continue;
      mine.push(d.start[r]);
      ms += d.ms[r];
      songs.set(t, (songs.get(t) ?? 0) + 1);
    }
    const m = (t: number) => new Date(t).getFullYear() * 12 + new Date(t).getMonth();
    const m0 = m(a.from);
    const bars = new Array(m(a.to - 86_400_001) - m0 + 1).fill(0);
    for (const t of mine) bars[Math.min(bars.length - 1, m(t) - m0)]++;
    return { mine, ms, songs: [...songs].sort((p, q) => q[1] - p[1]).slice(0, 8), bars };
  }, [d, a, focus]);

  if (!d || !a || !focus || !info) return null;
  const artist = focus.type === "artist" ? focus.id : d.tracks[focus.id].artist;
  const max = Math.max(1, ...info.bars);
  return (
    <aside className={`detail ${side}`} aria-label="Details" aria-live="polite">
      <button type="button" className="close" onClick={() => setFocus(null)} aria-label="Close details">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      <h2>{focus.type === "artist" ? d.artists[artist] : d.tracks[focus.id].name}</h2>
      {focus.type === "track" && (
        <button type="button" className="link" onClick={() => setFocus({ type: "artist", id: artist })}>
          {d.artists[artist]}
        </button>
      )}
      {info.mine.length === 0 ? (
        <p>No plays in this date range.</p>
      ) : (
        <>
          <p>
            {num(info.mine.length)} plays, {(info.ms / 3_600_000).toFixed(1)} hours. First on {day(info.mine[0])}, last on {day(info.mine[info.mine.length - 1])}.
          </p>
          <svg className="bars" viewBox={`0 0 ${info.bars.length} 1`} preserveAspectRatio="none" role="img" aria-label={`Plays per month, highest ${max}`}>
            {info.bars.map((v, i) => (
              <rect key={i} x={i + 0.1} width={0.8} y={1 - v / max} height={v / max} />
            ))}
          </svg>
          <p className="ends">
            <span>{month(a.from)}</span>
            <span>{month(a.to - 86_400_001)}</span>
          </p>
          {focus.type === "artist" && (
            <ol className="songs">
              {info.songs.map(([t, n]) => (
                <li key={t}>
                  <button type="button" onClick={() => setFocus({ type: "track", id: t })}>
                    {d.tracks[t].name}
                  </button>
                  <span>{num(n)}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </aside>
  );
}
