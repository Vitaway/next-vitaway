import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONDITION_REMINDER_IDS,
  focusActions,
  foodTipKeys,
  missingConditionReminders,
  parseConditions,
  suggestsReview,
} from "../lib/plus/conditions.ts";

test("reads what the quiz saves, in a fixed order", () => {
  assert.deepEqual(parseConditions("High Cholesterol,Diabetes"), ["diabetes", "cholesterol"]);
  assert.deepEqual(parseConditions(["Heart Disease", "Hypertension"]), ["hypertension", "heart"]);
  assert.deepEqual(parseConditions('["diabetes"]'), ["diabetes"]);
});

test("None, Other, empty and odd values give nothing", () => {
  for (const v of ["None", "Other", "", null, undefined, 3, "gout"]) assert.deepEqual(parseConditions(v), []);
});

test("blood sugar for diabetes, blood pressure for hypertension and heart disease, nothing for cholesterol alone", () => {
  assert.deepEqual(focusActions(["diabetes"]), ["glucose"]);
  assert.deepEqual(focusActions(["hypertension"]), ["bp"]);
  assert.deepEqual(focusActions(["heart"]), ["bp"]);
  assert.deepEqual(focusActions(["diabetes", "hypertension", "heart"]), ["glucose", "bp"]);
  assert.deepEqual(focusActions(["cholesterol"]), []);
});

test("one food tip per condition", () => {
  assert.deepEqual(foodTipKeys(["diabetes", "heart"]), ["focus_tip_diabetes", "focus_tip_heart"]);
});

test("a review is suggested for heart disease or two or more conditions, not for one common condition", () => {
  assert.equal(suggestsReview(["diabetes"]), false);
  assert.equal(suggestsReview(["cholesterol"]), false);
  assert.equal(suggestsReview(["heart"]), true);
  assert.equal(suggestsReview(["diabetes", "hypertension"]), true);
  assert.equal(suggestsReview([]), false);
});

test("reminders are made once and only for what is missing", () => {
  const names = { glucose: "Check your blood sugar", bp: "Check your blood pressure" };
  const all = missingConditionReminders(["diabetes", "hypertension"], names, []);
  assert.deepEqual(all.map((r) => r.id), [CONDITION_REMINDER_IDS.glucose, CONDITION_REMINDER_IDS.bp]);
  assert.deepEqual(all.map((r) => r.type), ["glucose", "bp"]);
  assert.deepEqual(all[0].times, ["7:30"]);
  assert.equal(all[0].active, true);
  assert.deepEqual(missingConditionReminders(["diabetes", "hypertension"], names, [CONDITION_REMINDER_IDS.glucose]).map((r) => r.type), ["bp"]);
  assert.deepEqual(missingConditionReminders(["diabetes"], names, [CONDITION_REMINDER_IDS.glucose]), []);
  assert.deepEqual(missingConditionReminders([], names, []), []);
});
