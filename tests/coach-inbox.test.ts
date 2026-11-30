import { test } from "node:test";
import assert from "node:assert/strict";
import { inboxBadge, notificationRoom, waitLabel } from "../lib/plus/coach-inbox.ts";

test("inbox badges carry a word", () => {
  assert.deepEqual(inboxBadge({ triage: "urgent", status: "waiting", waiting_minutes: 3 }), { text: "Urgent", tone: "bad" });
  assert.equal(inboxBadge({ triage: "support_needed", status: "waiting", waiting_minutes: 3 }).text, "Support needed");
  assert.equal(inboxBadge({ triage: "waiting", status: "waiting", waiting_minutes: 125 }).text, "Waiting 2 h");
  assert.equal(inboxBadge({ triage: "answered", status: "answered", waiting_minutes: null }).text, "Answered");
  assert.equal(waitLabel(0), "1 min");
  assert.equal(waitLabel(3000), "2 d");
});

test("only a Vitaway chat notification opens a chat", () => {
  assert.equal(notificationRoom({ source: "vitaway", chatId: "12" }), 12);
  assert.equal(notificationRoom({ source: "mirafood", chatId: "12" }), null);
  assert.equal(notificationRoom({}), null);
});
