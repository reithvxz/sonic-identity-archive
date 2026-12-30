import type { Metadata } from "next";
import { Cleaning } from "@/components/pages";

export const metadata: Metadata = { title: "Method" };

export default function Page() {
  return (
    <div className="prose">
      <h2>What counts</h2>
      <p>
        A song counts as played from 30 seconds on. Shorter streams still matter for skips and sessions. Spotify records when a stream ended; the start shown here is that moment minus the time played, in your browser&apos;s time zone, even for
        music played while travelling.
      </p>
      <Cleaning />

      <h2>Eras</h2>
      <p>
        Each week becomes a list of shares: how much of it went to each of your 40 most played artists, plus one bucket for everyone else. Weeks with fewer than 15 plays are joined to the next. An algorithm (optimal partitioning) then looks at every
        possible way to cut the timeline and picks the one where weeks inside an era look most alike, paying a price for each cut so it doesn&apos;t slice up ordinary week-to-week noise. An era lasts at least six weeks.
      </p>
      <p>
        <strong>How it was tested.</strong> The sample generator plants four changes. Across 12 random versions, all four were found within two weeks and nothing extra was. In 12 versions where taste never changed, it found none. Those planted
        changes are sharp, though. Real taste often drifts, and then the cut date is a midpoint, not an event.
      </p>

      <h2>Obsessions</h2>
      <p>
        For every song, the busiest 28-day window. Songs rank higher when that window holds many plays and a large part of all plays the song ever got. A song has worn off once a later 28-day window holds less than a quarter of the peak.
      </p>

      <h2>Loyalty</h2>
      <p>
        An artist enters rotation with 5 plays inside 30 days and leaves after 90 days of silence. The curve is a Kaplan-Meier estimate, the method medical studies use when some patients are still alive at the end: artists still playing count for as
        long as they have lasted so far. Only the first stay is measured, so a comeback isn&apos;t counted. If you narrow the date range, artists who were already around look newer than they are.
      </p>

      <h2>Rhythm</h2>
      <p>
        More than 30 minutes without music starts a new session. Sessions of three songs or more are described by length, skips, shuffle, variety of artists and starting hour, then grouped with k-means. The number of groups, two to five, is the one
        with the best silhouette score. The names are written from whatever sets each group apart most; they describe habits, not moods.
      </p>

      <h2>What this can&apos;t tell you</h2>
      <p>
        Genre, mood and energy aren&apos;t in the file, and Spotify closed that data to new apps in November 2024, so this site makes no claims about them. It also can&apos;t know who was holding the phone: a shared account mixes everyone&apos;s taste.
      </p>

      <h2>Privacy</h2>
      <p>
        Your file is opened by code running in this tab. The site is a set of static pages with no server behind them, and its security policy blocks the page from connecting anywhere else. IP addresses, country and username are in Spotify&apos;s
        file, but they are never read. Nothing is stored unless you tick the box, and then only in this browser.
      </p>
    </div>
  );
}
