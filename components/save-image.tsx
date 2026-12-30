"use client";

import { finding, facts } from "@/lib/findings";
import { layout, paint, type View } from "@/lib/layouts";
import { month } from "@/lib/format";
import { useHistory } from "./history";

const W = 1080;
const H = 1350;

/** Draws a portrait card with the groove and this page's finding, then downloads it. */
export function SaveImage({ view }: { view: View }) {
  const { data, analysis, who } = useHistory();
  if (!data || !analysis || view === "method") return null;
  const save = async () => {
    await document.fonts.ready;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const font = (size: number, weight: number) => (g.font = `${weight} ${size}px "Archivo Variable", sans-serif`);
    g.fillStyle = "#e9ecee";
    g.fillRect(0, 0, W, H);
    g.save();
    g.translate(110, 40);
    paint(g, layout("home", data, analysis, 859, 859, null), 1.7);
    g.restore();
    g.fillStyle = "#111417";
    const title = view === "home" ? `${month(analysis.from)} to ${month(analysis.to - 86_400_001)}, on one groove` : finding(view, data, analysis, who).title;
    font(58, 650);
    const lines: string[] = [];
    let line = "";
    for (const word of title.split(" ")) {
      if (g.measureText(`${line} ${word}`).width > W - 160 && line) {
        lines.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    lines.push(line);
    lines.slice(0, 3).forEach((l, i) => g.fillText(l, 80, 990 + i * 66));
    font(28, 450);
    g.fillText(facts(analysis).map(([n, l]) => `${n} ${l}`).join(",  "), 80, 1218);
    g.fillStyle = "#4d565d";
    g.fillText(data.source === "sample" ? "Sonic Identity (sample data, not a real person)" : "Sonic Identity", 80, 1270);
    const a = document.createElement("a");
    a.download = `sonic-identity-${view}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  };
  return (
    <button type="button" className="link" onClick={save}>
      Save as image
    </button>
  );
}
