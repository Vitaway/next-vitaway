import { test } from "node:test";
import assert from "node:assert/strict";
import { COACH_IDLE_MS, careKind, careRoleOf, isCareTeamUser, isCoachIdle, roleTitle } from "../lib/plus/coach-rules.ts";

test("every care console login may use the care side; clients and partner admins may not", () => {
  assert.equal(isCareTeamUser({ role: "coach" }), true);
  assert.equal(isCareTeamUser({ role: "professional", roles: ["coach"] }), true);
  assert.equal(isCareTeamUser({ role: "health_coach" }), true);
  assert.equal(isCareTeamUser({ role: "nutritionist" }), true);
  assert.equal(isCareTeamUser({ role: "registered_nurse" }), true);
  assert.equal(isCareTeamUser({ role: "medical_doctor" }), true);
  assert.equal(isCareTeamUser({ role: "pharmacist" }), true);
  assert.equal(isCareTeamUser({ role: "ehr_staff", roles: ["front_desk"] }), true);
  assert.equal(isCareTeamUser({ role: "front_desk", roles: ["front_desk"] }), true);
  assert.equal(isCareTeamUser({ role: "admin" }), true);
  assert.equal(isCareTeamUser({ role: "consumer", roles: ["client"] }), false);
  assert.equal(isCareTeamUser({ role: "organization_admin", roles: ["partner_admin"] }), false);
  assert.equal(isCareTeamUser({}), false);
});

test("the role shapes the care side", () => {
  assert.equal(careKind("nutritionist"), "nutritionist");
  assert.equal(careKind("ehr_staff"), "front_desk");
  assert.equal(careKind("front_desk"), "front_desk");
  assert.equal(careKind("coach"), "coach");
  assert.equal(careKind("registered_nurse"), "coach");
  assert.equal(careKind(undefined), "coach");
  assert.equal(careRoleOf({ role: "ehr_staff", roles: ["front_desk"] }), "ehr_staff");
  assert.equal(careRoleOf({ role: "consumer", roles: ["client", "coach"] }), "coach");
  assert.equal(careRoleOf({ role: "consumer", roles: ["client"] }), null);
  assert.equal(roleTitle("registered_nurse"), "Nurse");
  assert.equal(roleTitle("ehr_staff"), "Front desk");
  assert.equal(roleTitle("mystery"), "Care team");
});

test("an unused care sign-in ends", () => {
  assert.equal(isCoachIdle(1_000, 1_000 + COACH_IDLE_MS - 1), false);
  assert.equal(isCoachIdle(1_000, 1_000 + COACH_IDLE_MS), true);
  assert.equal(isCoachIdle(Number.NaN, 1_000), true);
});
