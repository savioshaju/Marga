"use client";

import { useEffect, useState } from "react";
import { readSample, type Reading } from "@/lib/agent/parts";

/** The saved reading of one sample document, once it is loaded. */
export function useSample(id: string): Reading | null {
  const [reading, setReading] = useState<Reading | null>(null);
  useEffect(() => {
    let wanted = true;
    // Keep the labelled tile available if a preview fails. Opening it can retry the reading.
    readSample(id).then((found) => wanted && setReading(found)).catch(() => {});
    return () => {
      wanted = false;
    };
  }, [id]);
  return reading;
}
