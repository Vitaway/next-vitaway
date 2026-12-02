import { test } from "node:test";
import assert from "node:assert/strict";
import { addedFood, foodsEdited, reviewProblem, toDraft, toSubmission, withGrams } from "../lib/plus/coach-meals.ts";

const foods = [{ name: "Beans", grams: 150, portion: "1 cup", unit_key: "cup", quantity: 1 }];

test("changing grams drops the old portion wording", () => {
  const [food] = toDraft(foods);
  const next = withGrams(food, 200);
  assert.equal(next.portion, "200 g");
  assert.equal(next.unit_key, null);
  assert.equal(foodsEdited(foods, [next]), true);
  assert.equal(foodsEdited(foods, toDraft(foods)), false);
  assert.equal(withGrams(food, 99999).grams, 5000);
});

test("only server fields are sent", () => {
  const sent = toSubmission([addedFood({ food_key: "mf:1", name: "Rice" }, "n1")]);
  assert.equal(sent[0].food_id, "mf:1");
  assert.equal("uid" in sent[0], false);
});

test("a retake needs a reason", () => {
  assert.ok(reviewProblem("needs_retake", "  "));
  assert.equal(reviewProblem("needs_retake", "Too dark"), null);
  assert.equal(reviewProblem("reviewed", ""), null);
});
