import { test } from "node:test";
import assert from "node:assert/strict";
import { changedHabits, cleanDraft, type HabitValues } from "../lib/plus/habit-draft.ts";

const saved: HabitValues = { water_glasses: 3, steps: 2000, sleep_hours: 7, mood: 4 };

test("nothing changed, nothing to save", () => {
  assert.deepEqual(changedHabits(saved, {}), []);
  assert.deepEqual(changedHabits(saved, { water_glasses: 3, steps: 2000, sleep_hours: 7, mood: 4 }), []);
});

test("a different value is a change, in a fixed order", () => {
  assert.deepEqual(changedHabits(saved, { mood: 2, water_glasses: 5 }), ["water_glasses", "mood"]);
});

test("nothing logged yet counts as zero, and a mood of none is not 'unchanged'", () => {
  const empty: HabitValues = { water_glasses: null, steps: null, sleep_hours: null, mood: null };
  assert.deepEqual(changedHabits(empty, { water_glasses: 0, steps: 0 }), []);
  assert.deepEqual(changedHabits(empty, { water_glasses: 1 }), ["water_glasses"]);
  assert.deepEqual(changedHabits(empty, { mood: 3 }), ["mood"]);
});

test("moving a slider back to the saved value clears the change", () => {
  assert.deepEqual(cleanDraft(saved, { steps: 2000, water_glasses: 6 }), { water_glasses: 6 });
});
