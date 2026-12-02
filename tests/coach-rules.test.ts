import { test } from "node:test";
import assert from "node:assert/strict";
import { COACH_IDLE_MS, isCoachIdle, isCoachUser } from "../lib/plus/coach-rules.ts";

test("only coaches may use the coach side", () => {
  assert.equal(isCoachUser({ role: "coach" }), true);
  assert.equal(isCoachUser({ role: "professional", roles: ["coach"] }), true);
  assert.equal(isCoachUser({ role: "health_coach" }), true);
  assert.equal(isCoachUser({ role: "nutritionist" }), true);
  assert.equal(isCoachUser({ role: "registered_nurse" }), false);
  assert.equal(isCoachUser({ role: "consumer", roles: ["client"] }), false);
  assert.equal(isCoachUser({ role: "front_desk", roles: ["front_desk"] }), false);
  assert.equal(isCoachUser({}), false);
});

test("an unused coach sign-in ends", () => {
  assert.equal(isCoachIdle(1_000, 1_000 + COACH_IDLE_MS - 1), false);
  assert.equal(isCoachIdle(1_000, 1_000 + COACH_IDLE_MS), true);
  assert.equal(isCoachIdle(Number.NaN, 1_000), true);
});
