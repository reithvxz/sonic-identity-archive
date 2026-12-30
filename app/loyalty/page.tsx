import type { Metadata } from "next";
import { LoyaltyDetails } from "@/components/pages";

export const metadata: Metadata = { title: "Loyalty" };

export default function Page() {
  return <LoyaltyDetails />;
}
