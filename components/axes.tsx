"use client";

import type { Ref } from "react";
import { hour, month } from "@/lib/format";
import { groovePath, homeGeometry, loyaltyRows, obsessionRows, plotBox, timeScale, type View } from "@/lib/layouts";
import { useHistory } from "./history";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const cut = (s: string, px: number) => {
  const n = Math.floor(px / 7);
  return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
};

/** Labels drawn over the canvas. Positions come from the same functions the marks use. */
export function Axes({ view, w, h, spinner }: { view: View; w: number; h: number; spinner: Ref<SVGGElement> }) {
  const { data: d, analysis: a, setFocus } = useHistory();
  if (!d || !a) return null;
  const b = plotBox(view, w, h);
  const svg = (children: React.ReactNode) => (
    <svg key={view} className="axes" width={w} height={h} role="presentation">
      {children}
    </svg>
  );

  if (view === "home") {
    const g = homeGeometry(a, w, h);
    return svg(
      <g ref={spinner}>
        <path className="groove" d={groovePath(a, w, h)} />
        {MONTHS.map((m, i) => {
          const th = ((i + 0.5) / 12) * 2 * Math.PI;
          return (
            <text key={m} x={g.cx + Math.sin(th) * (g.R + 14)} y={g.cy - Math.cos(th) * (g.R + 14) + 4} textAnchor="middle">
              {m}
            </text>
          );
        })}
      </g>,
    );
  }

  if (view === "method") return null;

  if (view === "eras" || view === "obsessions") {
    const X = timeScale(a, b.l, b.r);
    const ticks: number[] = [];
    const s = new Date(a.from);
    const months = (a.to - a.from) / 2.63e9;
    const step = months > 72 ? 24 : months > 30 ? 12 : months > 10 ? 3 : 1;
    const c = new Date(s.getFullYear(), step >= 12 ? 12 : s.getMonth() + 1, 1);
    while (c.getTime() < a.to) {
      ticks.push(c.getTime());
      c.setMonth(c.getMonth() + step);
    }
    const time = ticks
      .filter((t) => X(t) < b.r - 24)
      .map((t) => (
        <text key={t} x={X(t)} y={h - 6} textAnchor="middle">
          {step >= 12 ? new Date(t).getFullYear() : month(t)}
        </text>
      ));
    if (view === "eras")
      return svg(
        <>
          {[0, 6, 12, 18, 24].map((q) => (
            <text key={q} x={b.l - 8} y={b.t + (q / 24) * (b.b - b.t) + 4} textAnchor="end">
              {hour(q)}
            </text>
          ))}
          {a.eras?.slice(1).map((e) => <line key={e.from} x1={X(e.from)} x2={X(e.from)} y1={8} y2={b.b + 6} />)}
          {time}
        </>,
      );
    const rows = a.obsessions.slice(0, obsessionRows(h));
    const rowH = (b.b - b.t) / Math.max(1, rows.length);
    return svg(
      <>
        {rows.map((o, i) => (
          <g key={o.track} className="pick" onClick={() => setFocus({ type: "track", id: o.track })}>
            <text x={0} y={b.t + (i + 0.5) * rowH - 2} className="strong">
              {cut(d.tracks[o.track].name, b.l - 14)}
            </text>
            <text x={0} y={b.t + (i + 0.5) * rowH + 13}>
              {cut(d.artists[d.tracks[o.track].artist], b.l - 14)}
            </text>
          </g>
        ))}
        {time}
      </>,
    );
  }

  if (view === "loyalty") {
    const spells = a.loyalty?.spells.slice(0, loyaltyRows(h)) ?? [];
    const rowH = (b.b - b.t) / Math.max(1, spells.length);
    const max = Math.max(1, ...spells.map((s) => s.days));
    const step = max > 1500 ? 730 : max > 500 ? 365 : 90;
    return svg(
      <>
        {spells.map((s, i) => (
          <text key={s.artist} x={0} y={b.t + (i + 0.5) * rowH + 4} className={s.ended ? "pick" : "pick now"} onClick={() => setFocus({ type: "artist", id: s.artist })}>
            {cut(d.artists[s.artist], b.l - 12)}
          </text>
        ))}
        {Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step)
          .filter((q) => b.l + (q / max) * (b.r - b.l) < b.r - 30)
          .map((q) => (
            <text key={q} x={b.l + (q / max) * (b.r - b.l)} y={h - 6} textAnchor="start">
              {q === 0 ? "first play" : step >= 365 ? `${q / 365} ${q === 365 ? "year" : "years"}` : `${q} days`}
            </text>
          ))}
      </>,
    );
  }

  return svg(
    <>
      {[0, 6, 12, 18, 24].map((q) => (
        <text key={q} x={b.l - 8} y={b.t + (q / 24) * (b.b - b.t) + 4} textAnchor="end">
          {hour(q)}
        </text>
      ))}
      {DAYS.map((m, i) => (
        <text key={m} x={b.l + ((i + 0.5) / 7) * (b.r - b.l)} y={h - 6} textAnchor="middle">
          {m}
        </text>
      ))}
    </>,
  );
}
