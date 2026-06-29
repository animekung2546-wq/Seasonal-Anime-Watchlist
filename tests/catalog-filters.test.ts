import assert from "node:assert/strict";
import test from "node:test";

import {
  addAnimeFeedback,
  parseDiscoverQuery,
  parseLibraryQuery,
} from "../lib/catalog-filters";
import { loadDiscoverResults } from "../lib/discover";

const anime = (id: number) => ({
  anilistId: id,
  titleRomaji: `Anime ${id}`,
  titleEnglish: null,
  titleNative: null,
  coverImageUrl: null,
  totalEpisodes: 12,
  season: "SUMMER",
  seasonYear: 2026,
  format: "TV",
  airingStatus: "FINISHED",
  nextAiringEpisode: null,
});

test("discover defaults to all seasons and releasing anime", () => {
  assert.deepEqual(
    parseDiscoverQuery({}, new Date("2026-03-31T17:00:00.000Z")),
    { ok: true, value: { search: "", page: 1, airingStatus: "RELEASING" } },
  );
});

test("title search ignores season and year", () => {
  assert.deepEqual(
    parseDiscoverQuery({ search: "  Frieren  ", season: "FALL", year: "2023" }),
    { ok: true, value: { search: "Frieren", page: 1 } },
  );
});

test("automatic airing mode adapts to browsing versus title search", () => {
  assert.deepEqual(parseDiscoverQuery({ airingStatus: "DEFAULT" }), {
    ok: true, value: { search: "", page: 1, airingStatus: "RELEASING" },
  });
  assert.deepEqual(parseDiscoverQuery({ search: "Frieren", airingStatus: "DEFAULT" }), {
    ok: true, value: { search: "Frieren", page: 1 },
  });
});

test("automatic title search forwards no status to AniList", async () => {
  const parsed = parseDiscoverQuery({ search: "Frieren", airingStatus: "DEFAULT" });
  assert.equal(parsed.ok, true);
  let variables: Record<string, unknown> | undefined;
  if (parsed.ok) await loadDiscoverResults(parsed.value, async (input) => {
    variables = input; return { results: [], hasNextPage: false };
  });
  assert.equal(variables?.search, "Frieren");
  assert.equal("status" in (variables ?? {}), false);
});

test("season discovery retains optional year and page", () => {
  assert.deepEqual(parseDiscoverQuery({ season: "SPRING", year: "2026", page: "2" }), {
    ok: true,
    value: { search: "", page: 2, season: "SPRING", year: 2026, airingStatus: "RELEASING" },
  });
});

test("title search retains an explicit airing status", () => {
  assert.deepEqual(parseDiscoverQuery({ search: "Frieren", airingStatus: "FINISHED" }), {
    ok: true,
    value: { search: "Frieren", page: 1, airingStatus: "FINISHED" },
  });
});

test("explicit all-status selection does not restore the releasing default", () => {
  assert.deepEqual(parseDiscoverQuery({ airingStatus: "" }), {
    ok: true,
    value: { search: "", page: 1 },
  });
  assert.deepEqual(parseDiscoverQuery({ search: "Frieren", airingStatus: "" }), {
    ok: true,
    value: { search: "Frieren", page: 1 },
  });
  assert.equal(parseDiscoverQuery({ airingStatus: ["", "RELEASING"] }).ok, false);
});

test("discover parses exact AniList format and airing status filters", () => {
  assert.deepEqual(
    parseDiscoverQuery({
      search: "Frieren",
      season: "FALL",
      year: "2024",
      format: "TV_SHORT",
      airingStatus: "RELEASING",
    }),
    {
      ok: true,
      value: {
        search: "Frieren",
        page: 1,
        format: "TV_SHORT",
        airingStatus: "RELEASING",
      },
    },
  );
});

test("discover rejects repeated, unknown, and unrealistic filters", () => {
  for (const query of [
    { season: "AUTUMN" },
    { year: "1959" },
    { year: "2026.5" },
    { search: ["one", "two"] },
    { format: "tv" },
    { format: ["TV", "MOVIE"] },
    { airingStatus: "WATCHING" },
    { airingStatus: ["FINISHED", "RELEASING"] },
    { page: "0" },
    { page: "1.5" },
    { page: "01" },
    { page: ["1", "2"] },
    { year: "2026" },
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

test("identical concurrent discover queries coalesce and cached results are copied", async () => {
  let calls = 0;
  let release!: () => void;
  const wait = new Promise<void>((resolve) => { release = resolve; });
  const search = async () => { calls += 1; await wait; return { results: [anime(1)], hasNextPage: true }; };
  const input = { search: "  FRIEREN ", season: "SUMMER" as const, year: 2026 };
  const first = loadDiscoverResults(input, search, () => 10_000);
  const second = loadDiscoverResults({ ...input, search: "frieren" }, search, () => 10_000);
  release();
  const [a, b] = await Promise.all([first, second]);
  assert.equal(calls, 1);
  assert.equal(a.ok && b.ok, true);
  if (a.ok && b.ok) {
    assert.notEqual(a.results, b.results);
    a.results[0].titleRomaji = "mutated";
    const cached = await loadDiscoverResults(input, search, () => 10_001);
    assert.equal(cached.ok && cached.results[0].titleRomaji, "Anime 1");
  }
  assert.equal(calls, 1);
});

test("discover pages separately, coalesces page two, and omits implicit filters from title search", async () => {
  const variables: unknown[] = [];
  let release!: () => void;
  const wait = new Promise<void>((resolve) => { release = resolve; });
  const search = async (value: unknown) => {
    variables.push(value);
    if ((value as { page: number }).page === 2) await wait;
    return { results: [anime((value as { page: number }).page)], hasNextPage: true };
  };
  const page1 = await loadDiscoverResults({ search: "page-cache-frieren", page: 1 }, search);
  const page2a = loadDiscoverResults({ search: "page-cache-frieren", page: 2 }, search);
  const page2b = loadDiscoverResults({ search: "page-cache-frieren", page: 2 }, search);
  release();
  const [second, duplicate] = await Promise.all([page2a, page2b]);
  assert.deepEqual(variables, [
    { search: "page-cache-frieren", page: 1, perPage: 24 },
    { search: "page-cache-frieren", page: 2, perPage: 24 },
  ]);
  assert.deepEqual(page1, { ok: true, results: [anime(1)], hasNextPage: true });
  assert.deepEqual(second, duplicate);
});

test("discover forwards format and airing status and separates their cache entries", async () => {
  const variables: unknown[] = [];
  const search = async (value: unknown) => {
    variables.push(value);
    return { results: [anime(variables.length)], hasNextPage: false };
  };
  const base = { search: "cache-filter", season: "SUMMER" as const, year: 2026 };

  await loadDiscoverResults({ ...base, format: "TV", airingStatus: "RELEASING" }, search);
  await loadDiscoverResults({ ...base, format: "MOVIE", airingStatus: "RELEASING" }, search);
  await loadDiscoverResults({ ...base, format: "TV", airingStatus: "FINISHED" }, search);

  assert.deepEqual(variables, [
    { search: "cache-filter", page: 1, perPage: 24, season: "SUMMER", seasonYear: 2026, format: "TV", status: "RELEASING" },
    { search: "cache-filter", page: 1, perPage: 24, season: "SUMMER", seasonYear: 2026, format: "MOVIE", status: "RELEASING" },
    { search: "cache-filter", page: 1, perPage: 24, season: "SUMMER", seasonYear: 2026, format: "TV", status: "FINISHED" },
  ]);
});

test("discover cache expires after 60 seconds", async () => {
  let calls = 0;
  const search = async () => ({ results: [anime(++calls)], hasNextPage: false });
  const input = { search: "expiry-case", season: "SPRING" as const, year: 2025 };
  await loadDiscoverResults(input, search, () => 1_000);
  await loadDiscoverResults(input, search, () => 60_999);
  assert.equal(calls, 1);
  await loadDiscoverResults(input, search, () => 61_000);
  assert.equal(calls, 2);
});

test("discover errors are not cached", async () => {
  let calls = 0;
  const search = async () => {
    calls += 1;
    if (calls === 1) throw new Error("temporary");
    return { results: [anime(2)], hasNextPage: false };
  };
  const input = { search: "error-case", season: "WINTER" as const, year: 2024 };
  assert.equal((await loadDiscoverResults(input, search, () => 2_000)).ok, false);
  assert.equal((await loadDiscoverResults(input, search, () => 2_001)).ok, true);
  assert.equal(calls, 2);
});

test("discover cache evicts the oldest entry after 100 keys", async () => {
  let calls = 0;
  const search = async () => ({ results: [anime(++calls)], hasNextPage: false });
  for (let index = 0; index <= 100; index += 1) {
    await loadDiscoverResults(
      { search: `cap-${index}`, season: "FALL", year: 2026 },
      search,
      () => 50_000,
    );
  }
  assert.equal(calls, 101);
  await loadDiscoverResults(
    { search: "cap-100", season: "FALL", year: 2026 },
    search,
    () => 50_001,
  );
  assert.equal(calls, 101);
  await loadDiscoverResults(
    { search: "cap-0", season: "FALL", year: 2026 },
    search,
    () => 50_001,
  );
  assert.equal(calls, 102);
});
