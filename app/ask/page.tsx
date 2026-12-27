import type { Metadata } from "next";
import { Ask } from "@/components/ask/Ask";

export const metadata: Metadata = { title: "Ask Marga" };

export default function AskPage() {
  return <Ask />;
}
