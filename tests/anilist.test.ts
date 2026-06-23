import assert from "node:assert/strict";
import test from "node:test";
import { getAnimeById, searchAnime, searchAnimePage } from "../lib/anilist";

const validMedia = {
  id: 154587,
  title: {
    romaji: "Sousou no Frieren",
    english: "Frieren: Beyond Journey's End",
    native: "葬送のフリーレン",
  },
  coverImage: { large: "https://img.example/frieren.jpg" },
  episodes: 28,
  season: "FALL",
  seasonYear: 2023,
  format: "TV",
  status: "FINISHED",
  nextAiringEpisode: null,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("maps AniList media fields to an AnimeSnapshot", async () => {
  const fakeFetch = async () =>
    jsonResponse({ data: { Page: { pageInfo: { hasNextPage: false }, media: [validMedia] } } });

  const result = await searchAnime(
    { search: "Frieren", season: "FALL", seasonYear: 2023 },
    fakeFetch as typeof fetch,
  );

  assert.deepEqual(result, [
    {
      anilistId: 154587,
      titleRomaji: "Sousou no Frieren",
      titleEnglish: "Frieren: Beyond Journey's End",
      titleNative: "葬送のフリーレン",
      coverImageUrl: "https://img.example/frieren.jpg",
      totalEpisodes: 28,
      season: "FALL",
      seasonYear: 2023,
      format: "TV",
      airingStatus: "FINISHED",
      nextAiringEpisode: null,
    },
  ]);
});

test("maps optional AniList media fields to null", async () => {
  const fakeFetch = async () =>
    jsonResponse({
      data: {
        Page: {
          pageInfo: { hasNextPage: false },
          media: [
            {
              ...validMedia,
              title: { romaji: "Sousou no Frieren", english: null, native: null },
              coverImage: null,
              episodes: null,
              season: null,
              seasonYear: null,
              format: null,
              status: null,
            },
          ],
        },
      },
    });

  const [anime] = await searchAnime({}, fakeFetch as typeof fetch);
  assert.deepEqual(anime, {
    anilistId: 154587,
    titleRomaji: "Sousou no Frieren",
    titleEnglish: null,
    titleNative: null,
    coverImageUrl: null,
    totalEpisodes: null,
    season: null,
    seasonYear: null,
    format: null,
    airingStatus: null,
    nextAiringEpisode: null,
  });
});

test("returns a typed AniList page with airing progress", async () => {
  const calls: Array<RequestInit | undefined> = [];
  const fakeFetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(init);
    return jsonResponse({
      data: {
        Page: {
          pageInfo: { hasNextPage: true },
          media: [{ ...validMedia, nextAiringEpisode: { episode: 12 } }],
        },
      },
    });
  };

  const result = await searchAnimePage(
    { page: 2, perPage: 24, status: "RELEASING" },
    fakeFetch as typeof fetch,
  );

  assert.equal(result.hasNextPage, true);
  assert.equal(result.results[0].nextAiringEpisode, 12);
  const request = JSON.parse(String(calls[0]?.body)) as { variables: unknown };
  assert.deepEqual(request.variables, { page: 2, perPage: 24, status: "RELEASING" });
});

test("rejects malformed pagination and airing progress", async () => {
  const malformedBodies: unknown[] = [
    { data: { Page: { media: [validMedia] } } },
    { data: { Page: { pageInfo: { hasNextPage: "yes" }, media: [validMedia] } } },
    { data: { Page: { pageInfo: { hasNextPage: false }, media: [{ ...validMedia, nextAiringEpisode: { episode: 0 } }] } } },
  ];
  for (const body of malformedBodies) {
    await assert.rejects(
      searchAnimePage({ page: 1, perPage: 24 }, (async () => jsonResponse(body)) as typeof fetch),
      new Error("AniList unavailable"),
    );
  }
});

test("fetches one authoritative anime snapshot by AniList ID", async () => {
  const calls: Array<RequestInit | undefined> = [];
  const fakeFetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(init);
    return jsonResponse({ data: { Media: validMedia } });
  };
  const anime = await getAnimeById(154587, fakeFetch as typeof fetch);
  assert.equal(anime.anilistId, 154587);
  const body = JSON.parse(String(calls[0]?.body)) as {
    query: string;
    variables: { id: number };
  };
  assert.deepEqual(body.variables, { id: 154587 });
  assert.match(body.query, /Media\(id:\s*\$id/);
});

test("detail lookup rejects mismatched and malformed AniList media", async () => {
  const bodies: unknown[] = [
    { data: { Media: { ...validMedia, id: 1 } } },
    { data: { Media: { ...validMedia, title: null } } },
    { data: { Media: null } },
    { errors: [{ message: "private resolver detail" }] },
  ];
  for (const body of bodies) {
    const fakeFetch = async () => jsonResponse(body);
    await assert.rejects(
      getAnimeById(154587, fakeFetch as typeof fetch),
      new Error("AniList unavailable"),
    );
  }
});

test("detail lookup rejects invalid requested IDs without fetching", async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    return jsonResponse({ data: { Media: validMedia } });
  };
  for (const id of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    await assert.rejects(
      getAnimeById(id, fakeFetch as typeof fetch),
      new Error("AniList unavailable"),
    );
  }
  assert.equal(calls, 0);
});

test("sends one POST request with JSON variables and an 8-second timeout signal", async () => {
  const calls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
  const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ input, init });
    return jsonResponse({ data: { Page: { pageInfo: { hasNextPage: false }, media: [] } } });
  };
  const variables = {
    search: "Frieren",
    season: "FALL",
    seasonYear: 2023,
    format: "TV_SHORT",
    status: "RELEASING",
  };

  await searchAnime(variables, fakeFetch as typeof fetch);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].input, "https://graphql.anilist.co");
  assert.equal(calls[0].init?.method, "POST");
  assert.deepEqual(calls[0].init?.headers, {
    "content-type": "application/json",
    accept: "application/json",
  });
  assert.ok(calls[0].init?.signal instanceof AbortSignal);
  const request = JSON.parse(String(calls[0].init?.body)) as {
    query: string;
    variables: typeof variables;
  };
  assert.deepEqual(request.variables, { page: 1, perPage: 24, ...variables });
  assert.match(request.query, /Page\(page:\s*\$page,\s*perPage:\s*\$perPage\)/);
  assert.match(request.query, /media\(type:\s*ANIME/);
  assert.match(request.query, /\$format:\s*MediaFormat/);
  assert.match(request.query, /\$status:\s*MediaStatus/);
  assert.match(request.query, /format:\s*\$format/);
  assert.match(request.query, /status:\s*\$status/);
});

test("normalizes HTTP 429 without leaking response internals", async () => {
  const fakeFetch = async () =>
    new Response("upstream-secret", { status: 429, statusText: "rate limited" });
  await assert.rejects(
    searchAnime({ search: "Frieren" }, fakeFetch as typeof fetch),
    new Error("AniList unavailable"),
  );
});

test("normalizes GraphQL errors without leaking response internals", async () => {
  const fakeFetch = async () =>
    jsonResponse({ errors: [{ message: "private resolver detail" }] });
  await assert.rejects(
    searchAnime({ search: "Frieren" }, fakeFetch as typeof fetch),
    new Error("AniList unavailable"),
  );
});

test("normalizes malformed or missing response data", async () => {
  const malformedBodies: unknown[] = [
    {},
    { data: null },
    { data: { Page: {} } },
    { data: { Page: { pageInfo: { hasNextPage: false }, media: "not-an-array" } } },
    { data: { Page: { pageInfo: { hasNextPage: false }, media: [{ ...validMedia, id: "154587" }] } } },
    { data: { Page: { pageInfo: { hasNextPage: false }, media: [{ ...validMedia, title: null }] } } },
    { data: { Page: { pageInfo: { hasNextPage: false }, media: [{ ...validMedia, title: { romaji: "" } }] } } },
  ];

  for (const body of malformedBodies) {
    const fakeFetch = async () => jsonResponse(body);
    await assert.rejects(
      searchAnime({}, fakeFetch as typeof fetch),
      new Error("AniList unavailable"),
    );
  }
});

test("normalizes network, abort, and invalid JSON failures", async () => {
  const failures: Array<() => Promise<Response>> = [
    async () => Promise.reject(new Error("network-secret")),
    async () => Promise.reject(new DOMException("timed out", "AbortError")),
    async () => new Response("not json", { status: 200 }),
  ];

  for (const fakeFetch of failures) {
    await assert.rejects(
      searchAnime({}, fakeFetch as typeof fetch),
      new Error("AniList unavailable"),
    );
  }
});
