import assert from "node:assert/strict";
import test from "node:test";

import { allowedCoverUrl, currentSeason, progressPercent } from "../lib/dashboard";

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

test("currentSeason uses the Asia/Bangkok calendar at season and year boundaries", () => {
  const originalTimezone = process.env.TZ;
  process.env.TZ = "UTC";
  try {
    assert.deepEqual(currentSeason(new Date("2026-03-31T16:59:59.999Z")), {
      season: "ฤดูหนาว",
      year: 2026,
    });
    assert.deepEqual(currentSeason(new Date("2026-03-31T17:00:00.000Z")), {
      season: "ฤดูใบไม้ผลิ",
      year: 2026,
    });
    assert.deepEqual(currentSeason(new Date("2026-12-31T17:00:00.000Z")), {
      season: "ฤดูหนาว",
      year: 2027,
    });
  } finally {
    process.env.TZ = originalTimezone;
  }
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

test("allowedCoverUrl accepts only AniList HTTPS anime cover paths", () => {
  assert.equal(
    allowedCoverUrl("https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587.jpg"),
    "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587.jpg",
  );
  assert.equal(
    allowedCoverUrl("https://s4.anilist.co/images/example.jpg"),
    "https://s4.anilist.co/images/example.jpg",
  );
  for (const url of [
    "http://s4.anilist.co/file/anilistcdn/media/anime/cover/large/example.jpg",
    "https://s4.anilist.co/file/anilistcdn/user/avatar/example.png",
    "https://img.example/anime.jpg",
    "https://s4.anilist.co:444/file/anilistcdn/media/anime/cover/large/example.jpg",
    "https://s4.anilist.co/imagesevil/example.jpg",
    "not-a-url",
  ]) {
    assert.equal(allowedCoverUrl(url), null);
  }
  assert.equal(allowedCoverUrl(null), null);
});
