import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StopReminders } from "@/components/reminders/StopReminders";

export const metadata: Metadata = { title: "Stop reminders" };

/** Only for the Stop link in a reminder that was already asked for. Nothing on the website leads here. */
export default async function RemindersPage({ searchParams }: { searchParams: Promise<{ stopCode?: string }> }) {
  const { stopCode } = await searchParams;
  if (!stopCode) redirect("/ask");
  return <StopReminders code={stopCode} />;
}
