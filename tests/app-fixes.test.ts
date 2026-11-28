// Tracker v9.0 "Build now" app fixes. Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { bandFor, bmiViewFor } from "../lib/plus/bmi.ts";
import { bpFieldComplete, bpKeypadAppend } from "../lib/plus/bp-keypad.ts";
import { badgesRemaining, fetchBadgeBoard, parseBadgeBoard } from "../lib/plus/badge-board.ts";
import { reminderTapPath } from "../lib/plus/reminder-tap.ts";
import { planProfileFields, planReminder, todayIso } from "../lib/plus/onboarding-plan.ts";

test("BMI: adult gets a value and a category", () => {
  const v = bmiViewFor(70, 175, 30);
  assert.ok(Math.abs((v.value ?? 0) - 22.86) < 0.01);
  assert.equal(v.band, "healthy");
});

test("BMI: under 18 never gets an adult category or number (BL-013)", () => {
  const child = bmiViewFor(72, 150, 12);
  assert.equal(child.band, null);
  assert.equal(child.value, null);
  assert.equal(child.noteKey, "bmi_under_18");
  assert.equal(bmiViewFor(60, 170, 17).band, null);
  assert.equal(bmiViewFor(60, 170, 18).band, "healthy");
});

test("BMI: unknown age, height or weight hold back", () => {
  assert.equal(bmiViewFor(70, 175, 0).noteKey, "bmi_need_age");
  assert.equal(bmiViewFor(70, 0, 30).noteKey, "bmi_need_height");
  assert.equal(bmiViewFor(null, 175, 30).noteKey, "bmi_no_weight");
  assert.equal(bandFor(18.4), "underweight");
  assert.equal(bandFor(25), "overweight");
  assert.equal(bandFor(30), "obese");
});

const type = (keys: string, max: number) => [...keys].reduce((cur, k) => bpKeypadAppend(cur, k, max), "");

test("BP keypad: no leading zero, nothing above max, 3 digits at most (BL-003)", () => {
  assert.equal(bpKeypadAppend("", "0", 300), "");
  assert.equal(type("958", 300), "95"); // the old bug gave "958"
  assert.equal(type("072", 200), "72"); // the old bug gave "072"
  assert.equal(type("1234", 300), "123");
  assert.equal(type("25", 220), "25");
  assert.equal(bpKeypadAppend("25", "0", 220), "25"); // 250 > pulse max
  assert.equal(bpKeypadAppend("12", "x", 300), "12");
});

test("BP keypad: 2-digit readings move on, 12 waits for 120", () => {
  assert.equal(bpFieldComplete("95", 300), true);
  assert.equal(bpFieldComplete("80", 200), true);
  assert.equal(bpFieldComplete("72", 220), true);
  assert.equal(bpFieldComplete("12", 300), false);
  assert.equal(bpFieldComplete("120", 300), true);
  assert.equal(bpFieldComplete("", 300), false);
});

test("Badges: new endpoint lists earned and locked with progress", async () => {
  const board = parseBadgeBoard({
    earned_count: 1,
    total: 3,
    badges: [
      { code: "log_7", name: "Week", earned: false, progress: { current: 2, target: 7 } },
      { code: "first_log", name: "First", earned: true },
      { code: "lesson_5", name: "Lessons", earned: false, progress: { current: 4, target: 5 } },
    ],
  });
  assert.deepEqual(board.badges.map((b) => b.code), ["first_log", "lesson_5", "log_7"]);
  assert.equal(board.earnedCount, 1);
  assert.equal(badgesRemaining(board), 2);
  assert.equal(board.legacy, false);
});

test("Badges: falls back to /badges/ on 404 only", async () => {
  const calls: string[] = [];
  const board = await fetchBadgeBoard(async (path) => {
    calls.push(path);
    if (path.includes("/mobile/points/badges")) throw Object.assign(new Error("nf"), { status: 404 });
    return { badges: [{ id: 1, name: "Article" }], badge_number: 4 };
  });
  assert.deepEqual(calls, ["/api/v1/mobile/points/badges", "/badges/"]);
  assert.equal(board.legacy, true);
  assert.equal(board.badges[0].earned, true);
  await assert.rejects(
    fetchBadgeBoard(async () => {
      throw Object.assign(new Error("down"), { status: 500 });
    }),
  );
});

test("Reminder taps: medicine opens Pillbox (BL-122)", () => {
  assert.equal(reminderTapPath("med", "a"), "/medications");
  assert.equal(reminderTapPath("bp", "a"), "/log/bp");
  assert.equal(reminderTapPath("glucose", "a"), "/log/glucose");
  assert.equal(reminderTapPath("plan", "a"), "/home");
  assert.equal(reminderTapPath("other", "a b"), "/reminders/a%20b");
});

test("Onboarding plan fields match the backend contract (BL-151)", () => {
  const now = new Date(2026, 10, 13, 9, 0);
  const plan = { dailyGoal: 5, reminder: { hour: 7, minute: 5 }, streakGoal: 14 };
  assert.deepEqual(planProfileFields(plan, now), { daily_goal_minutes: 5, reminder_time: "07:05", streak_goal_days: 14, plan_started_on: "2026-11-13" });
  assert.equal(todayIso(now), "2026-11-13");
  const r = planReminder("Daily check-in", plan, now);
  assert.deepEqual(r.times, ["7:5"]);
  assert.deepEqual(r.repeatDays, ["Daily"]);
});

import { clinicWallToDate, formatClinicTime, clinicYmd, weekdayOfYmd } from "../lib/plus/clinicTime.ts";

test("X1: 2026-11-27T08:00:00Z shows 10:00 whatever the device zone is (run with TZ=America/New_York)", () => {
  const at = new Date("2026-11-27T08:00:00Z");
  assert.equal(formatClinicTime(at), "10:00");
  assert.equal(formatClinicTime("2026-11-27T22:30:00Z"), "00:30");
  assert.equal(clinicYmd("2026-11-27T22:30:00Z"), "2026-11-28");
});

test("X1: Kigali wall time converts back to the UTC instant", () => {
  assert.equal(clinicWallToDate(2026, 11, 27, 10, 0).toISOString(), "2026-11-27T08:00:00.000Z");
  assert.equal(weekdayOfYmd("2026-12-02"), 3);
});

import { readingJump } from "../lib/plus/reading-check.ts";

test("A2: weight over 5 kg from a reading in the last 7 days asks first; older or smaller does not", () => {
  const now = new Date("2026-11-27T10:00:00");
  const day = (n: number) => new Date(now.getTime() - n * 86_400_000);
  const w = (kg: string, at: Date) => ({ type: "weight", systolic: null, latest_value: kg, at });
  assert.equal(readingJump("weight", 250, [w("78", day(2))], now)?.lastText, "78 kg");
  assert.equal(readingJump("weight", 82, [w("78", day(2))], now), null);
  assert.equal(readingJump("weight", 250, [w("78", day(9))], now), null);
  assert.equal(readingJump("weight", 250, [], now), null);
});

test("A2: systolic over 40 mmHg and glucose over 150 mg/dL within 24 h ask first", () => {
  const now = new Date("2026-11-27T10:00:00");
  const hoursAgo = (n: number) => new Date(now.getTime() - n * 3_600_000);
  const bp = { type: "bp", systolic: 120, diastolic: 80, latest_value: "0", at: hoursAgo(30) };
  assert.equal(readingJump("bp", 170, [bp], now)?.lastText, "120/80 mmHg");
  assert.equal(readingJump("bp", 150, [bp], now), null);
  const g = (at: Date) => ({ type: "glucose", systolic: null, latest_value: "100", at });
  assert.equal(readingJump("glucose", 300, [g(hoursAgo(5))], now)?.lastText, "100 mg/dL");
  assert.equal(readingJump("glucose", 300, [g(hoursAgo(30))], now), null);
  assert.equal(readingJump("glucose", 240, [g(hoursAgo(5))], now), null);
});

import { storedAlertOf, needsTopCard, alertTone } from "../lib/plus/alert-feedback.ts";

test("X3: the app reads the stored level, never computes one", () => {
  const low = storedAlertOf({ id: 5, alert_level: "low1", alert_reason: "r", needs_check: false });
  assert.equal(low?.level, "low1");
  assert.deepEqual(low?.advice, ["fifteen_fifteen"]);
  assert.equal(storedAlertOf({ type: "weight", alert_level: null }), null);
  assert.equal(storedAlertOf({ alert: { level: "care_team", advice: ["check_ketones"], needs_check: true } })?.needsCheck, true);
  assert.equal(needsTopCard("low2"), true);
  assert.equal(needsTopCard("care_team"), false);
  assert.equal(alertTone("above_target"), "warn");
});

import { formatClinicHma, clinicSameDay } from "../lib/plus/clinicTime.ts";

test("X1: chat times and day breaks follow Kigali, not the device", () => {
  assert.equal(formatClinicHma("2026-11-27T08:00:00Z"), "10:00 AM");
  assert.equal(formatClinicHma("2026-11-27T22:30:00Z"), "12:30 AM");
  assert.equal(clinicSameDay(new Date("2026-11-27T21:30:00Z"), new Date("2026-11-27T23:30:00Z")), false);
});
