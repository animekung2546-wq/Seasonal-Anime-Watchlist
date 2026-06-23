import assert from "node:assert/strict";
import test from "node:test";

import { initialPagination, paginationFailure, paginationSuccess, validDiscoverPayload } from "../lib/discover-client";

const anime = {
  anilistId: 101, titleRomaji: "Frieren", titleEnglish: null, titleNative: null,
  coverImageUrl: null, totalEpisodes: 28, season: "FALL", seasonYear: 2023,
  format: "TV", airingStatus: "FINISHED", nextAiringEpisode: null,
};

test("validDiscoverPayload accepts a complete serialized result", () => {
  assert.equal(validDiscoverPayload({ results: [{ ...anime, ownerProgress: { currentEpisode: 6, status: "WATCHING" } }], hasNextPage: true }), true);
});

test("validDiscoverPayload rejects malformed titles and episode/status fields", () => {
  for (const changed of [
    { titleRomaji: "" }, { titleEnglish: 4 }, { totalEpisodes: -1 },
    { seasonYear: 2023.5 }, { airingStatus: 4 }, { nextAiringEpisode: 0 },
  ]) assert.equal(validDiscoverPayload({ results: [{ ...anime, ...changed }], hasNextPage: true }), false);
});

test("validDiscoverPayload rejects malformed owner progress", () => {
  for (const ownerProgress of [
    { currentEpisode: -1, status: "WATCHING" }, { currentEpisode: 1, status: "INVALID" },
    { currentEpisode: 1.5, status: "COMPLETED" }, null,
  ]) assert.equal(validDiscoverPayload({ results: [{ ...anime, ownerProgress }], hasNextPage: false }), false);
});

test("validDiscoverPayload rejects unexpected top-level keys", () => {
  assert.equal(validDiscoverPayload({ results: [anime], hasNextPage: false, token: "secret" }), false);
});

test("validDiscoverPayload rejects private anime keys", () => {
  for (const extra of [{ userId: "private" }, { privateNote: "secret" }]) {
    assert.equal(validDiscoverPayload({ results: [{ ...anime, ...extra }], hasNextPage: false }), false);
  }
});

test("validDiscoverPayload rejects private owner progress keys", () => {
  for (const extra of [{ note: "secret" }, { token: "secret" }]) {
    assert.equal(validDiscoverPayload({
      results: [{ ...anime, ownerProgress: { currentEpisode: 1, status: "WATCHING", ...extra } }],
      hasNextPage: false,
    }), false);
  }
});

test("pagination failure preserves items and retry page", () => {
  const state = initialPagination([anime], true);
  assert.deepEqual(paginationFailure(state), { ...state, loading: false, error: true });
});

test("pagination success deduplicates and advances exactly one page", () => {
  const state = initialPagination([anime], true);
  const next = paginationSuccess(state, [{ ...anime, titleEnglish: "Updated" }, { ...anime, anilistId: 202 }], false);
  assert.equal(next.items.length, 2);
  assert.equal(next.items[0].titleEnglish, "Updated");
  assert.equal(next.nextPage, 3);
  assert.equal(next.hasNextPage, false);
});

test("initialPagination resets query state", () => {
  assert.deepEqual(initialPagination([{ ...anime, anilistId: 303 }], false), {
    items: [{ ...anime, anilistId: 303 }], nextPage: 2, hasNextPage: false, loading: false, error: false,
  });
});
