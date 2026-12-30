import type { Metadata } from "next";
import { ObsessionsDetails } from "@/components/pages";

export const metadata: Metadata = { title: "Obsessions" };

export default function Page() {
  return <ObsessionsDetails />;
}
