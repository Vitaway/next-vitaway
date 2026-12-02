import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateBody } from "../lib/plus/body-estimate.ts";

test("adults: rough averages by sex, a little lighter-framed after 60", () => {
  assert.deepEqual(estimateBody(30, "M"), { height: 168, weight: 62 });
  assert.deepEqual(estimateBody(30, "F"), { height: 158, weight: 55 });
  assert.deepEqual(estimateBody(30, "Prefer Not to Say"), { height: 163, weight: 58 });
  assert.deepEqual(estimateBody(65, "F"), { height: 156, weight: 58 });
  assert.equal(estimateBody(85, "M")!.height, 164);
});

test("weight rises with age for the same height", () => {
  assert.ok(estimateBody(50, "M")!.weight > estimateBody(25, "M")!.weight);
  assert.ok(estimateBody(70, "M")!.weight > estimateBody(50, "M")!.weight);
});

test("teenagers and children are smaller, and grow with age", () => {
  const ten = estimateBody(10, "M")!;
  const fifteen = estimateBody(15, "M")!;
  assert.ok(ten.height < fifteen.height && fifteen.height < 168);
  assert.ok(ten.weight < fifteen.weight);
  assert.ok(estimateBody(12, "F")!.height > estimateBody(12, "M")!.height);
});

test("no guess for babies, nonsense or missing ages", () => {
  for (const age of [0, 1, -3, 200, Number.NaN]) assert.equal(estimateBody(age, "M"), null);
});
