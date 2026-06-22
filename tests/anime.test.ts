import assert from "node:assert/strict";
import test from "node:test";
import {
  ratingSummary,
  statuses,
  validateProgress,
  validateScore,
  type WatchStatus,
} from "../lib/anime";

test("statuses expose the supported watch states in order", () => {
  assert.deepEqual(statuses, [
    "PLANNING",
    "WATCHING",
    "COMPLETED",
    "ON_HOLD",
    "DROPPED",
  ]);

  const status: WatchStatus = statuses[0];
  assert.equal(status, "PLANNING");
});

test("validateProgress accepts zero and the episode-count boundary", () => {
  assert.doesNotThrow(() => validateProgress(0, 12));
  assert.doesNotThrow(() => validateProgress(12, 12));
});

test("validateProgress accepts progress when the episode count is unknown", () => {
  assert.doesNotThrow(() => validateProgress(100, null));
});

test("validateProgress rejects negative progress with a stable error", () => {
  assert.throws(
    () => validateProgress(-1, 12),
    new Error("Episode progress must be a non-negative integer within the total"),
  );
});

test("validateProgress rejects progress beyond the episode count", () => {
  assert.throws(
    () => validateProgress(13, 12),
    new Error("Episode progress must be a non-negative integer within the total"),
  );
});

test("validateProgress rejects fractional progress", () => {
  assert.throws(
    () => validateProgress(1.5, 12),
    new Error("Episode progress must be a non-negative integer within the total"),
  );
});

test("validateProgress rejects non-finite progress", () => {
  const error = new Error(
    "Episode progress must be a non-negative integer within the total",
  );
  assert.throws(() => validateProgress(Number.NaN, 12), error);
  assert.throws(() => validateProgress(Number.POSITIVE_INFINITY, 12), error);
});

test("validateProgress rejects malformed episode totals", () => {
  const error = new Error(
    "Episode progress must be a non-negative integer within the total",
  );
  for (const total of [Number.NaN, Number.POSITIVE_INFINITY, -1, 12.5]) {
    assert.throws(() => validateProgress(0, total), error);
  }
});

test("validateScore accepts null and integer scores from one through ten", () => {
  assert.doesNotThrow(() => validateScore(null));
  for (let score = 1; score <= 10; score += 1) {
    assert.doesNotThrow(() => validateScore(score));
  }
});

test("validateScore rejects scores outside the range or fractional scores", () => {
  const error = new Error("Score must be null or an integer from 1 to 10");
  assert.throws(() => validateScore(0), error);
  assert.throws(() => validateScore(11), error);
  assert.throws(() => validateScore(7.5), error);
});

test("ratingSummary ignores unrated entries", () => {
  assert.deepEqual(ratingSummary([10, 8, null]), { average: 9, count: 2 });
});

test("ratingSummary reports an empty summary when all entries are unrated", () => {
  assert.deepEqual(ratingSummary([null]), { average: null, count: 0 });
});

test("ratingSummary does not round the arithmetic mean", () => {
  assert.deepEqual(ratingSummary([10, 9, 8]), { average: 9, count: 3 });
  assert.deepEqual(ratingSummary([10, 9, 7]), {
    average: 26 / 3,
    count: 3,
  });
});

test("ratingSummary rejects malformed non-null scores with a stable error", () => {
  const error = new Error("Score must be null or an integer from 1 to 10");
  for (const score of [Number.NaN, Number.POSITIVE_INFINITY, 0, 11]) {
    assert.throws(() => ratingSummary([10, score, null]), error);
  }
});
