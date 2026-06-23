import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { AnimeSnapshot } from "../lib/anilist";
import type { OwnedProgress } from "../lib/library";
import { mergeOwnerProgress, searchParamsToRawQuery } from "../lib/discover-pagination";

const anime: AnimeSnapshot = {
  anilistId: 101,
  titleRomaji: "Sousou no Frieren",
  titleEnglish: "Frieren: Beyond Journey's End",
  titleNative: null,
  coverImageUrl: "https://example.test/frieren.jpg",
  totalEpisodes: 28,
  season: "FALL",
  seasonYear: 2023,
  format: "TV",
  airingStatus: "FINISHED",
  nextAiringEpisode: null,
};

test("searchParamsToRawQuery preserves single and repeated values", () => {
  const params = new URLSearchParams("search=Frieren&format=TV&format=MOVIE");
  assert.deepEqual(searchParamsToRawQuery(params), {
    search: "Frieren",
    format: ["TV", "MOVIE"],
  });
});

test("mergeOwnerProgress serializes only public snapshot and owner progress fields", () => {
  const progress = new Map<number, OwnedProgress>([
    [101, { currentEpisode: 7, status: "WATCHING" }],
  ]);
  assert.deepEqual(mergeOwnerProgress([anime, { ...anime, anilistId: 202 }], progress), [
    { ...anime, ownerProgress: { currentEpisode: 7, status: "WATCHING" } },
    { ...anime, anilistId: 202 },
  ]);
  const json = JSON.stringify(mergeOwnerProgress([anime], progress));
  for (const forbidden of ["userId", "privateNote", "note", "score", "account", "token"]) {
    assert.equal(json.includes(forbidden), false);
  }
});

test("discover GET follows the authenticated pagination contract", () => {
  const source = readFileSync(new URL("../app/api/discover/route.ts", import.meta.url), "utf8");
  const auth = source.indexOf("await requireUser()");
  const parse = source.indexOf("const parsed = parseDiscoverQuery(");
  const load = source.indexOf("const discovery = await loadDiscoverResults(");
  const owned = source.indexOf("const progress = listOwnedProgressByAniListIds(");
  assert.ok(auth >= 0 && auth < parse && parse < load && load < owned);
  assert.doesNotMatch(source, /searchParams\.get\(["']userId["']\)/);
  assert.match(source, /status:\s*400/);
  assert.match(source, /status:\s*503/);
  assert.match(source, /\{ error: discovery\.message \}/);
  assert.match(source, /user\.id/);
  assert.match(source, /results:[\s\S]*hasNextPage/);
});
