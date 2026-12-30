"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { finding } from "@/lib/findings";
import type { View } from "@/lib/layouts";
import { Detail } from "./detail";
import { HistoryProvider, useHistory } from "./history";
import { SaveImage } from "./save-image";
import { Stage } from "./stage";
import { RangePicker, Search } from "./toolbar";
import { UploadDialog, useUpload } from "./upload";

const NAV: { href: string; label: string; view: View }[] = [
  { href: "/eras", label: "Eras", view: "eras" },
  { href: "/obsessions", label: "Obsessions", view: "obsessions" },
  { href: "/loyalty", label: "Loyalty", view: "loyalty" },
  { href: "/rhythm", label: "Rhythm", view: "rhythm" },
  { href: "/method", label: "Method", view: "method" },
];

function Frame({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/$/, "") || "/";
  const view = NAV.find((n) => n.href === path)?.view ?? (path === "/" ? "home" : "method");
  const known = path === "/" || NAV.some((n) => n.href === path);
  const { data, analysis, who, busy } = useHistory();
  const upload = useUpload();
  // The heading lives outside the routed page, so scrolling to the top is done here instead of by the router.
  useEffect(() => {
    window.scrollTo(0, 0); // newer browsers return a promise here, so it must not be the effect's return value
  }, [path]);
  const f = finding(view, data, analysis, who);
  const mine = data?.source === "file";

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <Link href="/" scroll={false} className="brand" aria-current={path === "/" ? "page" : undefined}>
          Sonic Identity
        </Link>
        <nav aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} scroll={false} aria-current={path === n.href ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <button type="button" className="btn small" onClick={upload.open}>
          {mine ? "Your file" : "Add your history"}
        </button>
      </header>
      <main id="main" className={busy ? "busy" : ""} aria-busy={busy}>
        {known && view !== "method" && (
          <div className="tools">
            <p className="source">{data ? (mine ? "Showing your history" : "Sample data: an invented listener with invented artists") : "Loading the sample"}</p>
            <RangePicker />
            <Search />
          </div>
        )}
        {known && (
          <section className={`hero hero-${view}`}>
            <div className="say">
              <h1>{f.title}</h1>
              <p>{f.lead}</p>
              {view === "home" && (
                <div className="row">
                  <button type="button" className="btn" onClick={upload.open}>
                    Add your history
                  </button>
                  <Link href="/eras" scroll={false} className="link">
                    Explore the sample
                  </Link>
                </div>
              )}
              {view !== "home" && <SaveImage view={view} />}
            </div>
            {view !== "method" && <Stage view={view} />}
          </section>
        )}
        <div className="page">{children}</div>
      </main>
      <footer className="foot">
        <p>
          Built by <a href="https://github.com/reithvxz">Okan Athallah Maredith</a>. <a href="https://github.com/reithvxz/sonic-identity-archive">Read the code</a>.
        </p>
        <p>Not affiliated with Spotify.</p>
      </footer>
      <Detail side={view === "home" ? "left" : "right"} />
      <UploadDialog dialog={upload.ref} />
    </>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <HistoryProvider>
      <Frame>{children}</Frame>
    </HistoryProvider>
  );
}
