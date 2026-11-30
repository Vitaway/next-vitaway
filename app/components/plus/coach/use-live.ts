"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { coachGet } from "@/lib/plus/coach";
import { usePlusPaths } from "@/lib/plus/plus-paths";

/** A coach read that refreshes while the screen is visible. */
export function useLive<T>(path: string, everyMs: number) {
  const { replace } = usePlusPaths();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const run = ++latest.current;
    try {
      const next = await coachGet<T>(path);
      if (run !== latest.current) return;
      setData(next);
      setError(null);
    } catch (err) {
      if ((err as { statusCode?: number }).statusCode === 401) replace("/coach/signin");
      else if (run === latest.current) setError(err instanceof Error ? err.message : "Could not load this.");
    }
  }, [path, replace]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, everyMs);
    return () => window.clearInterval(timer);
  }, [load, everyMs]);

  return { data, error, load };
}
