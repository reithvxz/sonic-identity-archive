import { num, span } from "./format";
import type { View } from "./layouts";
import type { Analysis, Dataset } from "./types";

type Who = { s: string; pron: "you" | "they"; poss: "your" | "their" };

/** The one sentence each page exists to say. Falls back to the question while loading. */
export function finding(view: View, d: Dataset | null, a: Analysis | null, who: Who): { title: string; lead: string } {
  const You = who.pron === "you" ? "You" : "They";
  switch (view) {
    case "home":
      return {
        title: "Every song you ever played, on one groove",
        lead: "One turn is a year. Each mark is a play, set further out the later in the day it started. Colours change when the taste behind them does.",
      };
    case "eras": {
      const lead = "Left to right is time, top to bottom is the hour of the day. Lines mark the weeks when the mix of artists shifted.";
      if (!a) return { title: "When did the taste change?", lead };
      if (!a.eras) return { title: "Not enough listening to find eras", lead: "This needs at least 26 weeks and 500 plays. Widen the date range or add more files." };
      const n = a.eras.length - 1;
      return { title: n === 0 ? `${who.s} taste never clearly changed` : `${who.s} taste changed ${n === 1 ? "once" : n === 2 ? "twice" : `${n} times`}`, lead };
    }
    case "obsessions": {
      const lead = "Each row is one song. The blue stretch is the 28 days when it was played most.";
      if (!a || !d) return { title: "Which songs were played to death?", lead };
      const o = a.obsessions[0];
      if (!o) return { title: "No song took over", lead: "A song counts here from 12 plays within 28 days. None got there in this range." };
      return { title: `${d.tracks[o.track].name} was played ${o.peakPlays} times in 28 days`, lead };
    }
    case "loyalty": {
      const lead = "Each row is an artist, lined up from the first play. Blue artists are still in rotation; black ones went quiet for 90 days or more.";
      if (!a) return { title: "How long do artists last?", lead };
      if (!a.loyalty) return { title: "Not enough artists to measure loyalty", lead: "This needs 20 artists with 5 plays inside a month. Widen the date range or add more files." };
      return {
        title: a.loyalty.medianDays === null ? "More than half the artists never left" : `Half of ${who.poss} artists are gone after ${span(a.loyalty.medianDays)}`,
        lead,
      };
    }
    case "rhythm": {
      const lead = "Every play by weekday and hour, coloured by the kind of session it belongs to.";
      if (!a) return { title: "What does a week sound like?", lead };
      if (!a.rhythm) return { title: "Not enough sessions to see a rhythm", lead: "This needs 60 sessions of three songs or more. Widen the date range or add more files." };
      const k = a.rhythm.kinds[0];
      const words = ["", "one way", "two ways", "three ways", "four ways", "five ways"];
      return { title: `${You} listen in ${words[a.rhythm.kinds.length]}, mostly ${k.name.toLowerCase()}`, lead };
    }
    case "method":
      return { title: "How the numbers are made", lead: "What gets counted, how each result is calculated, and where it can be wrong." };
  }
}

export function facts(a: Analysis) {
  return [
    [num(a.plays), "plays"],
    [num(a.hours), "hours"],
    [num(a.tracks), "songs"],
    [num(a.artists), "artists"],
  ] as const;
}
