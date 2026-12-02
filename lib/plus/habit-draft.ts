/**
 * Habits are edited as a draft and saved together with a button, so the member can see what changed.
 * The saved value comes from the server; a draft value that equals it is not a change.
 */
export type HabitKey = "water_glasses" | "steps" | "sleep_hours" | "mood";
export const HABIT_KEYS: readonly HabitKey[] = ["water_glasses", "steps", "sleep_hours", "mood"];

export type HabitValues = Record<HabitKey, number | null>;
export type HabitDraft = Partial<Record<HabitKey, number>>;

const same = (key: HabitKey, saved: number | null, next: number) =>
  key === "mood" ? saved !== null && Math.round(saved) === next : (saved ?? 0) === next;

/** The habits whose draft differs from what is saved, in a fixed order. */
export function changedHabits(saved: HabitValues, draft: HabitDraft): HabitKey[] {
  return HABIT_KEYS.filter((key) => draft[key] !== undefined && !same(key, saved[key], draft[key] as number));
}

/** Drop draft values that match what is saved, so "Save changes" only appears for a real change. */
export function cleanDraft(saved: HabitValues, draft: HabitDraft): HabitDraft {
  const changed = new Set(changedHabits(saved, draft));
  const out: HabitDraft = {};
  for (const key of HABIT_KEYS) if (changed.has(key)) out[key] = draft[key];
  return out;
}

/** Whether the habits card on screen has changes that are not saved yet (the card sets it, My Health reads it). */
let unsaved = false;
export const setHabitsUnsaved = (value: boolean) => {
  unsaved = value;
};
export const habitsUnsaved = () => unsaved;
