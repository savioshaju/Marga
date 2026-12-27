import type { Metadata } from "next";
import { TestPlan } from "@/components/test/TestPlan";

export const metadata: Metadata = { title: "Test page: plan", robots: { index: false } };

export default function TestPlanPage() {
  return <TestPlan />;
}
