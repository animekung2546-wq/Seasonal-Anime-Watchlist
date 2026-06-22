import assert from "node:assert/strict";
import test from "node:test";

import { formatRatingAggregate, shouldSuggestCompleted } from "../lib/anime-detail";
import { canLinkGoogle, hasGoogleLinkError, validateProfileInput } from "../lib/profile";

test("aggregate copy distinguishes no ratings and rounds only presentation", () => {
  assert.equal(formatRatingAggregate({ average: null, count: 0 }), "ยังไม่มีคะแนนจากผู้ชม");
  assert.equal(formatRatingAggregate({ average: 8.666, count: 3 }), "8.7 / 10 จาก 3 คน");
});

test("completion is only a suggestion at the exact known episode total", () => {
  assert.equal(shouldSuggestCompleted(12, 12, "WATCHING"), true);
  assert.equal(shouldSuggestCompleted(12, 12, "COMPLETED"), false);
  assert.equal(shouldSuggestCompleted(12, null, "WATCHING"), false);
});

test("profile validation accepts a trimmed name and blank or HTTPS image", () => {
  assert.deepEqual(validateProfileInput("  เมย์  ", ""), { name: "เมย์", image: null });
  assert.deepEqual(validateProfileInput("May", " https://example.com/me.jpg "), {
    name: "May",
    image: "https://example.com/me.jpg",
  });
  assert.throws(() => validateProfileInput("", ""), /ชื่อ/);
  assert.throws(() => validateProfileInput("x".repeat(81), ""), /80/);
  assert.throws(() => validateProfileInput("May", "http://example.com/a.jpg"), /HTTPS/);
});

test("Google link is gated by credentials and an existing provider account", () => {
  assert.equal(canLinkGoogle(false, ["credential"]), false);
  assert.equal(canLinkGoogle(true, ["credential"]), true);
  assert.equal(canLinkGoogle(true, ["credential", "google"]), false);
});

test("Google callback error accepts only the exact scalar flag", () => {
  assert.equal(hasGoogleLinkError(undefined), false);
  assert.equal(hasGoogleLinkError({}), false);
  assert.equal(hasGoogleLinkError({ authError: "google-link" }), true);
  assert.equal(hasGoogleLinkError({ authError: ["google-link"] }), false);
  assert.equal(hasGoogleLinkError({ authError: "provider-secret" }), false);
  assert.equal(hasGoogleLinkError({ authError: ["google-link", "raw"] }), false);
});
