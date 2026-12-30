import type { Metadata } from "next";
import { ErasDetails } from "@/components/pages";

export const metadata: Metadata = { title: "Eras" };

export default function Page() {
  return <ErasDetails />;
}
