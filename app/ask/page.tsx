import type { Metadata } from "next";
import { FirstMessage } from "@/components/ask/FirstMessage";

export const metadata: Metadata = { title: "Ask Marga" };

export default function AskPage() {
  return <FirstMessage />;
}
