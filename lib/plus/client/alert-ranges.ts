"use client";

import { mobileRequest } from "./api";
import { unwrapEnvelope } from "./insights";
import { useResource } from "./use-resource";

/** GET /mobile/alert-ranges: the member's own target ranges (X3). Numbers only matter here: they shade the chart band. */
export type AlertRanges = {
  care_category: string;
  has_hypertension: boolean;
  glucose: { unit: string; label: string; target_min: number | null; target_max: number | null } | null;
  blood_pressure: { unit: string; label: string; target_systolic_below: number | null; target_diastolic_below: number | null } | null;
};

export type ChartBand = { min: number | null; max: number | null; label: string };

export function useAlertRanges() {
  const r = useResource<AlertRanges | null>("/api/v1/mobile/alert-ranges", async () => {
    try {
      return unwrapEnvelope<AlertRanges>(await mobileRequest("/api/v1/mobile/alert-ranges"));
    } catch {
      return null;
    }
  }, { maxAgeMs: 300_000 });
  return r.data ?? null;
}

/** The band to shade for a reading type, or null (weight has none, and none while the ranges are unknown). */
export function bandFor(type: string, ranges: AlertRanges | null): ChartBand | null {
  if (!ranges) return null;
  if (type === "glucose" && ranges.glucose && (ranges.glucose.target_min != null || ranges.glucose.target_max != null)) {
    return { min: ranges.glucose.target_min, max: ranges.glucose.target_max, label: ranges.glucose.label };
  }
  if (type === "bp" && ranges.blood_pressure?.target_systolic_below != null) {
    return { min: null, max: ranges.blood_pressure.target_systolic_below, label: ranges.blood_pressure.label };
  }
  return null;
}
