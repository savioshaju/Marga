import type { Metadata } from "next";
import { Slip } from "@/components/slip/Slip";

export const metadata: Metadata = { title: "Printed slip" };

export default function SlipPage() {
  return <Slip />;
}
