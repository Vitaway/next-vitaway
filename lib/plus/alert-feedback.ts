/**
 * X3 / A1: the app never computes thresholds. The server judges every reading (evaluateReading) and stores
 * alert_level on it; the app only maps that stored level to wording, colour and next step.
 */

export type AlertLevel = "ok" | "above_target" | "care_team" | "urgent" | "low1" | "low2";
export type AlertTone = "ok" | "warn" | "bad";

export type StoredAlert = {
  level: AlertLevel;
  reason: string;
  advice: string[];
  needsCheck: boolean;
  observationId: number | null;
};

const LEVELS: AlertLevel[] = ["ok", "above_target", "care_team", "urgent", "low1", "low2"];

export function alertLevelOf(value: unknown): AlertLevel | null {
  return typeof value === "string" && (LEVELS as string[]).includes(value) ? (value as AlertLevel) : null;
}

/** Reads the alert fields off a stored reading or a create response; null when the server gave no level. */
export function storedAlertOf(row: unknown): StoredAlert | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  const nested = r.alert && typeof r.alert === "object" ? (r.alert as Record<string, unknown>) : null;
  const level = alertLevelOf(r.alert_level ?? nested?.level);
  if (!level) return null;
  const advice = Array.isArray(nested?.advice) ? (nested!.advice as unknown[]).map(String) : Array.isArray(r.advice) ? (r.advice as unknown[]).map(String) : [];
  // The 15-15 steps belong to both low levels even when the response carries no advice list.
  if ((level === "low1" || level === "low2") && !advice.includes("fifteen_fifteen")) advice.push("fifteen_fifteen");
  const id = Number(r.observation_id ?? r.id ?? 0);
  return {
    level,
    reason: String(r.alert_reason ?? nested?.reason ?? ""),
    advice,
    needsCheck: r.needs_check === true || nested?.needs_check === true,
    observationId: id > 0 ? id : null,
  };
}

export const alertTone = (level: AlertLevel): AlertTone => (level === "ok" ? "ok" : level === "above_target" ? "warn" : "bad");
export const isLow = (level: AlertLevel | null | undefined) => level === "low1" || level === "low2";
/** Levels that put a card at the top of Home. */
export const needsTopCard = (level: AlertLevel | null | undefined) => level === "urgent" || isLow(level);
