"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ENTER_DAYS, ENTER_PLAYS, LEAVE_DAYS } from "@/lib/analysis/loyalty";
import { facts, finding } from "@/lib/findings";
import { day, hour, month, num, pct, span } from "@/lib/format";
import { eraColor, kindColor } from "@/lib/layouts";
import type { Loyalty } from "@/lib/types";
import { useHistory } from "./history";
import { SaveImage } from "./save-image";

function Artist({ id }: { id: number }) {
  const { data, setFocus } = useHistory();
  return (
    <button type="button" className="name" onClick={() => setFocus({ type: "artist", id })}>
      {data?.artists[id]}
    </button>
  );
}

export function HomeDetails() {
  const { data, analysis: a, who } = useHistory();
  if (!a) return null;
  return (
    <>
      <dl className="facts">
        {facts(a).map(([n, l]) => (
          <div key={l}>
            <dt>{l}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <ul className="index">
        {(["eras", "obsessions", "loyalty", "rhythm"] as const).map((v) => (
          <li key={v}>
            <Link href={`/${v}`} scroll={false}>
              <span>{v[0].toUpperCase() + v.slice(1)}</span>
              <strong>{finding(v, data, a, who).title}</strong>
            </Link>
          </li>
        ))}
      </ul>
      <SaveImage view="home" />
    </>
  );
}

export function ErasDetails() {
  const { analysis: a, setRange } = useHistory();
  if (!a?.eras) return null;
  const n = a.eras.length;
  return (
    <ol className="eras">
      {a.eras.map((e, i) => {
        const top = Math.max(...e.signature.map((s) => Math.max(s.share, s.elsewhere)));
        return (
          <li key={e.from}>
            <div>
              <h2>
                <i style={{ background: eraColor(i, n) }} aria-hidden="true" />
                {month(e.from)} to {month(e.to - 86_400_001)}
              </h2>
              <p>
                {num(e.plays)} plays over {span((e.to - e.from) / 86_400_000)}, {num(e.hours)} hours.
                {e.shift !== null && ` The mix moved ${pct(e.shift)} of the way to completely different artists.`}
              </p>
              {n > 1 && (
                <button type="button" className="link" onClick={() => setRange(e.from, e.to)}>
                  Look only at this era
                </button>
              )}
            </div>
            <table>
              <caption>{n > 1 ? "Artists that set it apart" : "Most played artists"}</caption>
              <thead className="sr">
                <tr>
                  <th>Artist</th>
                  <th>Share of plays in this era</th>
                  {n > 1 && <th>Share in the rest of the history</th>}
                </tr>
              </thead>
              <tbody>
                {e.signature.map((s) => (
                  <tr key={s.artist}>
                    <th scope="row">
                      <Artist id={s.artist} />
                    </th>
                    <td className="bar">
                      <span style={{ width: `${(s.share / top) * 100}%`, background: eraColor(i, n) }} />
                      {n > 1 && <i style={{ left: `${(s.elsewhere / top) * 100}%` }} />}
                    </td>
                    <td className="n">{(s.share * 100).toFixed(1)}%</td>
                    {n > 1 && <td className="sr">{(s.elsewhere * 100).toFixed(1)}%</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </li>
        );
      })}
      {n > 1 && <li className="key">The thin line on each bar is that artist&apos;s share in the rest of the history.</li>}
    </ol>
  );
}

export function ObsessionsDetails() {
  const { data: d, analysis: a, setFocus } = useHistory();
  if (!a?.obsessions.length || !d) return null;
  const worn = a.obsessions.filter((o) => o.cooldownDays !== null);
  const quick = worn.filter((o) => o.cooldownDays! <= 14).length;
  return (
    <>
      <p className="big">
        {worn.length === 0
          ? "None of these songs has cooled down yet."
          : `${quick} of ${worn.length} wore off within two weeks of the peak: plays fell below a quarter of what they had been.`}
      </p>
      <div className="scroll">
        <table className="list">
          <thead>
            <tr>
              <th>Song</th>
              <th>Peak began</th>
              <th className="n">Plays in 28 days</th>
              <th className="n">Of all its plays</th>
              <th className="n">Wore off after</th>
            </tr>
          </thead>
          <tbody>
            {a.obsessions.map((o) => (
              <tr key={o.track}>
                <th scope="row">
                  <button type="button" className="name" onClick={() => setFocus({ type: "track", id: o.track })}>
                    {d.tracks[o.track].name}
                  </button>
                  <span>{d.artists[d.tracks[o.track].artist]}</span>
                </th>
                <td data-label="Peak began">{day(o.peakFrom)}</td>
                <td className="n" data-label="Plays in 28 days">{o.peakPlays}</td>
                <td className="n" data-label="Of all its plays">{pct(o.peakPlays / o.total)}</td>
                <td className="n" data-label="Wore off after">{o.cooldownDays === null ? "still going" : o.cooldownDays === 0 ? "under a day" : span(o.cooldownDays)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Curve({ l }: { l: Loyalty }) {
  const svg = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    // Drawn at its real width, so the labels stay readable on a phone.
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(svg.current!.parentElement!);
    return () => ro.disconnect();
  }, []);
  const H = W < 480 ? 240 : 300;
  const p = { l: 44, r: 12, t: 12, b: 30 };
  const max = Math.max(...l.spells.map((s) => s.days));
  const X = (x: number) => p.l + (x / max) * (W - p.l - p.r);
  const Y = (s: number) => p.t + (1 - s) * (H - p.t - p.b);
  const step = (get: (c: Loyalty["curve"][number]) => number) => l.curve.map((c, i) => (i ? `H${X(c.day)}V${Y(get(c))}` : `M${X(0)} ${Y(1)}`)).join("") + `H${X(max)}`;
  // The upper edge forwards, then the lower edge backwards
  const back = [...l.curve].reverse().map((c, i, all) => `${i === 0 ? `L${X(max)} ${Y(c.lo)}` : `V${Y(c.lo)}`}H${X(i === all.length - 1 ? 0 : c.day)}`).join("");
  const every = max > 1500 ? 365 * 2 : max > 500 ? 365 : 90;
  return (
    <svg ref={svg} className="curve" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Share of artists still in rotation by days since they entered. ${l.medianDays ? `Half are gone after ${span(l.medianDays)}.` : "More than half are still there at the end."}`}>
      {[0, 0.25, 0.5, 0.75, 1].map((s) => (
        <g key={s}>
          <line x1={p.l} x2={W - p.r} y1={Y(s)} y2={Y(s)} />
          <text x={p.l - 8} y={Y(s) + 4} textAnchor="end">
            {pct(s)}
          </text>
        </g>
      ))}
      {Array.from({ length: Math.floor(max / every) + 1 }, (_, i) => i * every).map((q) => (
        <text key={q} x={X(q)} y={H - 8} textAnchor={q ? "middle" : "start"}>
          {q === 0 ? (W < 480 ? "start" : "enters rotation") : every >= 365 ? `${q / 365} ${q === 365 ? "year" : "years"}` : `${q} days`}
        </text>
      ))}
      <path className="band" d={step((c) => c.hi) + back + "Z"} />
      <path className="step" d={step((c) => c.s)} />
      {l.medianDays && <path className="median" d={`M${p.l} ${Y(0.5)}H${X(l.medianDays)}V${Y(0)}`} />}
    </svg>
  );
}

export function LoyaltyDetails() {
  const { analysis: a } = useHistory();
  const l = a?.loyalty;
  if (!l) return null;
  const ended = l.spells.filter((s) => s.ended);
  const now = l.spells.filter((s) => !s.ended);
  const lost = [...ended].sort((p, q) => q.plays - p.plays).slice(0, 6);
  return (
    <>
      <section className="split">
        <div>
          <h2>Chance an artist is still around</h2>
          <p>
            {l.spells.length} artists entered rotation, meaning {ENTER_PLAYS} plays within {ENTER_DAYS} days. {ended.length} have since gone {LEAVE_DAYS} days without a play.
          </p>
          <p>
            The {now.length} still playing count as “at least this long”, so they don&apos;t drag the estimate down. The shaded band is the 95% interval.
          </p>
        </div>
        <Curve l={l} />
      </section>
      <section className="split even">
        <div>
          <h2>Still here the longest</h2>
          <ol className="songs">
            {now.slice(0, 6).map((s) => (
              <li key={s.artist}>
                <Artist id={s.artist} />
                <span>{span(s.days)}</span>
              </li>
            ))}
            {!now.length && <li>No artist from this range is still in rotation.</li>}
          </ol>
        </div>
        <div>
          <h2>Loved, then left</h2>
          <ol className="songs">
            {lost.map((s) => (
              <li key={s.artist}>
                <Artist id={s.artist} />
                <span>
                  {num(s.plays)} plays, last in {month(s.last)}
                </span>
              </li>
            ))}
            {!lost.length && <li>No artist has left yet.</li>}
          </ol>
        </div>
      </section>
    </>
  );
}

export function RhythmDetails() {
  const { analysis: a } = useHistory();
  const r = a?.rhythm;
  if (!r) return null;
  const clear = r.silhouette >= 0.5 ? "The groups are clearly separate" : r.silhouette >= 0.25 ? "The groups overlap somewhat" : "The groups blur into each other, so read them loosely";
  return (
    <>
      <div className="scroll">
        <table className="list">
          <thead>
            <tr>
              <th>Kind of session</th>
              <th className="n">Share</th>
              <th className="n">Usual start</th>
              <th className="n">Length</th>
              <th className="n">Songs</th>
              <th className="n">Skipped</th>
              <th className="n">Shuffled</th>
            </tr>
          </thead>
          <tbody>
            {r.kinds.map((k, i) => (
              <tr key={k.name}>
                <th scope="row">
                  <i style={{ background: kindColor(i) }} aria-hidden="true" />
                  {k.name}
                </th>
                <td className="n" data-label="Share">{pct(k.share)}</td>
                <td className="n" data-label="Usual start">around {hour(Math.round(k.peakHour))}</td>
                <td className="n" data-label="Length">{Math.round(k.medianMinutes)} min</td>
                <td className="n" data-label="Songs">{Math.round(k.tracks)}</td>
                <td className="n" data-label="Skipped">{pct(k.skipRate)}</td>
                <td className="n" data-label="Shuffled">{pct(k.shuffle)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="quiet">
        Based on {num(r.sessions)} sessions. {clear} (silhouette {r.silhouette.toFixed(2)} on a scale where 1 is perfect). Plays outside any session of three songs or more are faint grey.
      </p>
    </>
  );
}

export function Cleaning() {
  const { data: d } = useHistory();
  if (!d) return null;
  const c = d.cleaning;
  const skipKnown = d.flags.some((f) => f > 0);
  return (
    <p>
      In the history now loaded: {num(c.rows)} rows read, {num(c.notMusic)} dropped because they were podcasts, videos or had no song name, {num(c.duplicates)} dropped as exact duplicates, and {num(c.short)} kept but not counted as plays because they stopped before 30 seconds.
      {!skipKnown && " This file has no skip or shuffle information, so those columns read 0%."}
    </p>
  );
}
