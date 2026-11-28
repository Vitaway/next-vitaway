/**
 * A2: before saving weight, blood pressure or glucose, compare the new value with the member's latest reading of
 * that type. A big jump usually means a typo or the wrong scale, so the app asks "Is this right?" first.
 * "Save anyway" stores the reading with needs_check = true (the care team verifies it). Pure so it can be tested.
 */

export type CheckableType = "weight" | "bp" | "glucose";

export type PastReading = { type: string; systolic: number | null; diastolic?: number | null; latest_value: string; at: Date | null };

export type ReadingJump = { type: CheckableType; lastText: string; lastAt: Date };

export const WEIGHT_JUMP_KG = 5;
export const WEIGHT_WINDOW_MS = 7 * 86_400_000;
export const BP_SYSTOLIC_JUMP = 40;
export const GLUCOSE_JUMP_MG = 150;
export const GLUCOSE_WINDOW_MS = 24 * 3_600_000;

/** `next` is kg, systolic mmHg or glucose mg/dL. Returns the earlier reading to quote, or null when nothing looks off. */
export function readingJump(type: CheckableType, next: number, history: PastReading[], now: Date): ReadingJump | null {
  let last: (PastReading & { at: Date }) | null = null;
  for (const r of history) {
    if (r.type !== type || !r.at) continue;
    if (!last || r.at.getTime() > last.at.getTime()) last = r as PastReading & { at: Date };
  }
  if (!last) return null;
  const age = now.getTime() - last.at.getTime();
  if (type === "weight") {
    const kg = Number.parseFloat(last.latest_value);
    if (!Number.isFinite(kg) || age > WEIGHT_WINDOW_MS || Math.abs(next - kg) <= WEIGHT_JUMP_KG) return null;
    return { type, lastText: `${kg % 1 === 0 ? kg.toFixed(0) : kg.toFixed(1)} kg`, lastAt: last.at };
  }
  if (type === "bp") {
    const sys = last.systolic;
    if (sys == null || sys <= 0 || Math.abs(next - sys) <= BP_SYSTOLIC_JUMP) return null;
    return { type, lastText: `${sys}/${last.diastolic ?? "–"} mmHg`, lastAt: last.at };
  }
  const mg = Number.parseFloat(last.latest_value);
  if (!Number.isFinite(mg) || age > GLUCOSE_WINDOW_MS || Math.abs(next - mg) <= GLUCOSE_JUMP_MG) return null;
  return { type, lastText: `${Math.round(mg)} mg/dL`, lastAt: last.at };
}
