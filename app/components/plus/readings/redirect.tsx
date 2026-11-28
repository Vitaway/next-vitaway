"use client";

import { useEffect } from "react";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { CenterSpinner } from "../ui/vita";

/** Old links (/log/glucose, /metrics/bp, ...) land on the one-page My Health with the right card open. */
export default function RedirectTo({ path }: { path: string }) {
  const { replace } = usePlusPaths();
  useEffect(() => replace(path), [replace, path]);
  return <CenterSpinner />;
}
