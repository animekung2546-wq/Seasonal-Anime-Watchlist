import assert from "node:assert/strict";
import test from "node:test";

import { currentSeason, progressPercent } from "../lib/dashboard";

test("currentSeason maps calendar quarters to AniList seasons", () => {
  assert.deepEqual(currentSeason(new Date(2026, 0, 1)), {
    season: "ฤดูหนาว",
    year: 2026,
  });
  assert.deepEqual(currentSeason(new Date(2026, 5, 22)), {
    season: "ฤดูใบไม้ผลิ",
    year: 2026,
  });
  assert.deepEqual(currentSeason(new Date(2026, 8, 1)), {
    season: "ฤดูร้อน",
    year: 2026,
  });
  assert.deepEqual(currentSeason(new Date(2026, 11, 1)), {
    season: "ฤดูใบไม้ร่วง",
    year: 2026,
  });
});

test("progressPercent calculates and caps known episode progress", () => {
  assert.equal(progressPercent(3, 12), 25);
  assert.equal(progressPercent(12, 12), 100);
  assert.equal(progressPercent(13, 12), 100);
});

test("progressPercent uses a visible minimum for unknown totals", () => {
  assert.equal(progressPercent(0, null), 0);
  assert.equal(progressPercent(1, null), 12);
  assert.equal(progressPercent(20, null), 72);
});
