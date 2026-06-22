import assert from "node:assert/strict";
import test from "node:test";

import {
  addAnimeFeedback,
  parseDiscoverQuery,
  parseLibraryQuery,
} from "../lib/catalog-filters";
import { loadDiscoverResults } from "../lib/discover";

test("discover defaults to the current AniList season in Bangkok", () => {
  assert.deepEqual(
    parseDiscoverQuery({}, new Date("2026-03-31T17:00:00.000Z")),
    { ok: true, value: { search: "", season: "SPRING", year: 2026 } },
  );
});

test("discover accepts trimmed search and exact AniList seasons", () => {
  assert.deepEqual(
    parseDiscoverQuery({ search: "  Frieren  ", season: "FALL", year: "2024" }),
    { ok: true, value: { search: "Frieren", season: "FALL", year: 2024 } },
  );
});

test("discover rejects repeated, unknown, and unrealistic filters", () => {
  for (const query of [
    { season: "AUTUMN" },
    { year: "1959" },
    { year: "2026.5" },
    { search: ["one", "two"] },
  ]) {
    assert.deepEqual(parseDiscoverQuery(query, new Date("2026-01-01T00:00:00Z")), {
      ok: false,
      message: "ตัวกรองไม่ถูกต้อง กรุณาตรวจสอบฤดูกาลและปี",
    });
  }
});

test("library treats absent filters as all and parses valid filters", () => {
  assert.deepEqual(parseLibraryQuery({}, new Date("2026-01-01T00:00:00Z")), {
    ok: true,
    value: {},
  });
  assert.deepEqual(
    parseLibraryQuery({ status: "WATCHING", season: "WINTER", year: "2025" }),
    { ok: true, value: { status: "WATCHING", season: "WINTER", year: 2025 } },
  );
});

test("library rejects invalid values before they reach SQL", () => {
  for (const query of [
    { status: "PRIVATE" },
    { season: "winter" },
    { year: "999999999999999999999" },
    { status: ["WATCHING", "DROPPED"] },
  ]) {
    assert.equal(parseLibraryQuery(query, new Date("2026-01-01T00:00:00Z")).ok, false);
  }
});

test("add action feedback maps success and public errors", () => {
  assert.deepEqual(addAnimeFeedback({ error: "" }), {
    kind: "success",
    message: "เพิ่มเข้าคลังแล้ว",
  });
  assert.deepEqual(addAnimeFeedback({ error: "AniList unavailable" }), {
    kind: "error",
    message: "AniList ไม่พร้อมใช้งาน กรุณาลองใหม่ภายหลัง",
  });
  assert.deepEqual(addAnimeFeedback({ error: "unexpected internal detail" }), {
    kind: "error",
    message: "เพิ่มเข้าคลังไม่ได้ กรุณาลองใหม่",
  });
});

test("discover degradation calls AniList once and keeps the saved library useful", async () => {
  let calls = 0;
  const result = await loadDiscoverResults(
    { search: "", season: "SUMMER", year: 2026 },
    async () => {
      calls += 1;
      throw new Error("upstream details must not leak");
    },
  );
  assert.equal(calls, 1);
  assert.deepEqual(result, {
    ok: false,
    message: "AniList ไม่พร้อมใช้งานตอนนี้ แต่คลังที่บันทึกไว้ยังใช้งานได้",
  });
});
