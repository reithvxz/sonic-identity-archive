import type { Metadata } from "next";
import { RhythmDetails } from "@/components/pages";

export const metadata: Metadata = { title: "Rhythm" };

export default function Page() {
  return <RhythmDetails />;
}
