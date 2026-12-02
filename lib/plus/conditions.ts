/**
 * What the member told us in the sign-up quiz (chronic conditions) and what the app does with it:
 * quick actions, daily reminders, general food tips and, when it fits, a prompt to talk to the care team.
 * This is what the member REPORTED. It never changes alert ranges: only the care team sets those.
 */
import type { Reminder } from "./reminders";

export type ConditionKey = "diabetes" | "hypertension" | "cholesterol" | "heart";

export const CONDITION_ORDER: readonly ConditionKey[] = ["diabetes", "hypertension", "cholesterol", "heart"];

/** The text key that already names each condition in the quiz. */
export const CONDITION_LABEL_KEY: Record<ConditionKey, string> = {
  diabetes: "diabetes",
  hypertension: "hypertension",
  cholesterol: "cholesterol",
  heart: "heart_disease",
};

const WORDS: Record<string, ConditionKey> = {
  diabetes: "diabetes",
  hypertension: "hypertension",
  "high cholesterol": "cholesterol",
  cholesterol: "cholesterol",
  "heart disease": "heart",
  heart: "heart",
};

function pieces(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.flatMap(pieces);
  if (typeof raw !== "string") return [];
  const text = raw.trim();
  if (!text) return [];
  if (text.startsWith("[")) {
    try {
      return pieces(JSON.parse(text));
    } catch {
      /* not JSON: read it as a comma list */
    }
  }
  return text.split(",");
}

/** The known conditions in a fixed order, each once. "None", "Other" and unknown words are ignored. */
export function parseConditions(raw: unknown): ConditionKey[] {
  const found = new Set<ConditionKey>();
  for (const piece of pieces(raw)) {
    const key = WORDS[piece.trim().toLowerCase()];
    if (key) found.add(key);
  }
  return CONDITION_ORDER.filter((key) => found.has(key));
}

export type FocusAction = "glucose" | "bp";

/** Which readings to put in front of the member. Blood sugar for diabetes, blood pressure for the heart and pressure. */
export function focusActions(keys: readonly ConditionKey[]): FocusAction[] {
  const actions: FocusAction[] = [];
  if (keys.includes("diabetes")) actions.push("glucose");
  if (keys.includes("hypertension") || keys.includes("heart")) actions.push("bp");
  return actions;
}

/** Text keys for general food tips, one per condition. */
export function foodTipKeys(keys: readonly ConditionKey[]): string[] {
  return keys.map((key) => `focus_tip_${key}`);
}

/** Heart disease, or two or more conditions together: suggest a care team review. Never a diagnosis. */
export function suggestsReview(keys: readonly ConditionKey[]): boolean {
  return keys.includes("heart") || keys.length >= 2;
}

export const CONDITION_REMINDER_IDS: Record<FocusAction, string> = { glucose: "cond-glucose", bp: "cond-bp" };
/** Morning for blood sugar (before breakfast), early evening for blood pressure. */
export const CONDITION_REMINDER_TIME: Record<FocusAction, { hour: number; minute: number }> = {
  glucose: { hour: 7, minute: 30 },
  bp: { hour: 18, minute: 0 },
};

/** Daily reminders that fit the conditions and are not on this device yet. The member can edit or delete them. */
export function missingConditionReminders(
  keys: readonly ConditionKey[],
  names: Record<FocusAction, string>,
  existingIds: readonly string[],
  now: Date = new Date(),
): Reminder[] {
  return focusActions(keys)
    .filter((action) => !existingIds.includes(CONDITION_REMINDER_IDS[action]))
    .map((action) => ({
      id: CONDITION_REMINDER_IDS[action],
      type: action,
      name: names[action],
      times: [`${CONDITION_REMINDER_TIME[action].hour}:${CONDITION_REMINDER_TIME[action].minute}`],
      timeEnabled: [true],
      active: true,
      recurring: true,
      repeat: false,
      repeatDays: ["Daily"],
      isNotificationEnabled: true,
      dateCreated: now.toISOString(),
    }));
}
