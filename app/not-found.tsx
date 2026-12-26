import type { Metadata } from "next";
import { NotReady } from "@/components/NotReady";

export const metadata: Metadata = { title: "Not ready yet" };

export default function NotFound() {
  return <NotReady />;
}
