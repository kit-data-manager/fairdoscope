"use client";

import { useSearchParams } from "next/navigation";
import { Explorer } from "@/components/explorer";

/** Reads `?pid=` once; the Explorer owns all further state. */
export function PageContent() {
  const pid = useSearchParams().get("pid");
  return <Explorer initialPid={pid} />;
}
