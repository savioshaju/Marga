import type { Metadata } from "next";
import { Proof } from "@/components/proof/Proof";

export const metadata: Metadata = { title: "See Marga work" };

export default function ProofPage() {
  return <Proof />;
}
