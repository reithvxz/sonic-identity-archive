# Sonic Identity

**Live:** https://sonic-identity-taupe.vercel.app

Turns a full Spotify listening history into the story of your taste: when it changed, which songs you wore out, which artists stayed, and how you listen through the week. Everything runs in the browser, so the file never leaves your device.

![Four years of listening drawn as one spiral, one turn per year](docs/home.png)

## What it answers

| Page | Question | Method |
| --- | --- | --- |
| Home | What does the whole history look like? | One mark per play on a spiral, one turn per year |
| Eras | When did my taste change? | Change-point detection (optimal partitioning) on the weekly artist mix |
| Obsessions | Which songs did I play to death? | Busiest 28-day window and how fast it faded |
| Loyalty | How long do artists last? | Kaplan-Meier survival curve with 95% interval |
| Rhythm | When and how do I listen? | Sessions grouped with k-means, group count chosen by silhouette |

![Every play by weekday and hour](docs/rhythm.png)

The site opens with sample data: an invented listener with invented artists, always labelled as such. Add your own export to see yours. Both the Extended streaming history and the shorter Account data package work, as a zip or as JSON files.

## How well the analysis holds up

- The sample generator plants four taste changes. Across 12 random versions, all four are found within two weeks, with no extra ones.
- In 12 versions where taste never changes, none is reported.
- Those planted changes are sharp. Real taste often drifts, and then the date is a midpoint, not an event.
- Over 100,000 plays are analysed in well under a second on a laptop.
- Genre, mood and energy are not in Spotify's export, so the site makes no claims about them.

## Privacy

There is no backend. The site is a static export, and its Content Security Policy (`vercel.json`) blocks connections to any other origin. IP address, country and username are in Spotify's file but are never read. Nothing is stored unless you tick "Remember it in this browser".

## Run it

Needs Node.js 20.9 or newer.

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # analysis and parser tests
npm run build   # static site in out/
```

## Where things are

```text
lib/parse.ts        reads Spotify's files, drops private fields
lib/sample.ts       the invented listener, with known taste changes
lib/analysis/       eras, obsessions, loyalty, rhythm
lib/layouts.ts      where each play sits on every page
lib/worker.ts       runs the analysis off the main thread
components/stage.tsx  WebGL canvas that morphs between pages
tests/              what the claims above are based on
legacy/             the first version, a Streamlit dashboard with generated data
```

Built with Next.js, TypeScript, WebGL 2 and a Web Worker. Not affiliated with Spotify.

By Okan Athallah Maredith, Data Science Technology, Universitas Airlangga.
