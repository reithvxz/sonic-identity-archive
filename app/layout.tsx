import "@fontsource-variable/archivo/standard.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Shell } from "@/components/shell";

export const metadata: Metadata = {
  title: { default: "Sonic Identity: every song you ever played", template: "%s | Sonic Identity" },
  description: "Turn your full Spotify history into the story of your taste: when it changed, what you wore out and who stayed. Runs entirely in your browser.",
  authors: [{ name: "Okan Athallah Maredith", url: "https://github.com/reithvxz" }],
};
export const viewport: Viewport = { themeColor: "#e9ecee", colorScheme: "light" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
