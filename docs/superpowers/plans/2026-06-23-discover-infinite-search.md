# Discover Infinite Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Discover into an infinite AniList catalog that defaults to all currently airing anime, searches all anime by title, and shows public airing progress plus owner-only watch progress.

**Architecture:** Extend the typed AniList client with page metadata and next-airing data. Keep the first page server-rendered, load later pages through an authenticated Route Handler, and let one client grid own pagination state. Enrich public results with the signed-in user's saved progress after the public cache lookup.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, SQLite, AniList GraphQL, Node test runner through tsx, existing CSS.

---

## File map

- `lib/anilist.ts`: paged AniList response and next-airing validation.
- `lib/catalog-filters.ts`: optional season/year and page parsing rules.
- `lib/discover.ts`: paged cache plus owner-progress enrichment types.
- `lib/library.ts`: one owner-scoped lookup by returned AniList IDs.
- `app/api/discover/route.ts`: authenticated endpoint for subsequent pages.
- `app/components/discover-grid.tsx`: infinite-scroll state, deduplication, retry, and terminal rows.
- `app/components/discover-poster.tsx`: one poster with airing and private-progress badges.
- `app/components/discover-form.tsx`: All seasons and optional year controls.
- `app/(app)/discover/page.tsx`: server-rendered first page and grid composition.
- `app/globals.css`: poster badges, sentinel states, and responsive rules.
- `tests/anilist.test.ts`, `tests/catalog-filters.test.ts`, `tests/library.test.ts`: data and privacy contracts.
- `tests/discover-pagination.test.ts`, `tests/catalog-ui.test.ts`, `tests/cinema-noir-ui.test.ts`: endpoint and UI contracts.

Do not add dependencies, a shared cache, grid virtualization, or client state outside the Discover grid.

### Task 1: Add typed AniList pagination and airing progress

**Files:**
- Modify: `lib/anilist.ts`
- Modify: `tests/anilist.test.ts`

- [ ] **Step 1: Write failing page and next-airing tests**

Add tests that call `searchAnimePage` with a fake response containing `pageInfo: { hasNextPage: true }` and `nextAiringEpisode: { episode: 12 }`, then assert:

```ts
assert.deepEqual(result, {
  results: [{ ...expectedSnapshot, nextAiringEpisode: 12 }],
  hasNextPage: true,
});
assert.deepEqual(request.variables, { page: 2, perPage: 24, status: "RELEASING" });
```

Add malformed cases for missing `pageInfo`, non-boolean `hasNextPage`, and next episode `0`.

- [ ] **Step 2: Run the focused test and confirm the API is missing**

Run: `npx tsx --test tests/anilist.test.ts`

Expected: FAIL because `searchAnimePage` and `nextAiringEpisode` do not exist.

- [ ] **Step 3: Implement the paged result**

Add these public types:

```ts
export type AnimeSearchPage = {
  results: AnimeSnapshot[];
  hasNextPage: boolean;
};

export type SearchVariables = {
  page: number;
  perPage: number;
  search?: string;
  season?: string;
  seasonYear?: number;
  format?: string;
  status?: string;
};
```

Add `nextAiringEpisode: number | null` to `AnimeSnapshot`. Query `Page(page: $page, perPage: $perPage)`, `pageInfo { hasNextPage }`, and `nextAiringEpisode { episode }`. Validate a positive safe integer or `null`. Implement:

```ts
export async function searchAnimePage(
  variables: SearchVariables,
  fetcher: typeof fetch = fetch,
): Promise<AnimeSearchPage> {
  // Existing POST, timeout, normalized error, runtime validation.
}
```

Keep `searchAnime` as a compatibility wrapper that requests page 1 with 24 items and returns `.results`. Set `nextAiringEpisode: null` in the detail query snapshot when AniList omits it.

- [ ] **Step 4: Run AniList tests**

Run: `npx tsx --test tests/anilist.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add lib/anilist.ts tests/anilist.test.ts
git commit -m "feat: add paged AniList search"
```

### Task 2: Parse all-season discovery queries

**Files:**
- Modify: `lib/catalog-filters.ts`
- Modify: `tests/catalog-filters.test.ts`
- Modify: `app/components/discover-form.tsx`

- [ ] **Step 1: Write failing filter tests**

Assert the default and search cases:

```ts
assert.deepEqual(parseDiscoverQuery({}), {
  ok: true,
  value: { search: "", page: 1, airingStatus: "RELEASING" },
});

assert.deepEqual(parseDiscoverQuery({ search: " Frieren ", season: "FALL", year: "2023" }), {
  ok: true,
  value: { search: "Frieren", page: 1 },
});

assert.deepEqual(parseDiscoverQuery({ season: "SPRING", year: "2026", page: "2" }), {
  ok: true,
  value: { search: "", season: "SPRING", year: 2026, page: 2, airingStatus: "RELEASING" },
});
```

Reject `page=0`, fractional pages, repeated pages, a year without a season, and a repeated search value.

- [ ] **Step 2: Run and confirm current defaults fail**

Run: `npx tsx --test tests/catalog-filters.test.ts`

Expected: FAIL because season/year are currently required defaults and page is absent.

- [ ] **Step 3: Implement optional filters and page validation**

Return this shape:

```ts
type DiscoverQuery = {
  search: string;
  page: number;
  season?: AnimeSeason;
  year?: number;
  format?: AnimeFormat;
  airingStatus?: AnimeAiringStatus;
};
```

Use canonical positive integers for `page`. Default `airingStatus` to `RELEASING` only when search is empty. If trimmed search is nonempty, omit season, year, and the default status from the parsed result; retain an explicitly submitted airing status. Add an empty All seasons option and make year optional in `DiscoverForm`.

- [ ] **Step 4: Run filter and UI tests**

Run: `npx tsx --test tests/catalog-filters.test.ts tests/catalog-ui.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add lib/catalog-filters.ts app/components/discover-form.tsx tests/catalog-filters.test.ts tests/catalog-ui.test.ts
git commit -m "feat: support all-season anime discovery"
```

### Task 3: Page the cache and enrich owner progress

**Files:**
- Modify: `lib/discover.ts`
- Modify: `lib/library.ts`
- Modify: `tests/catalog-filters.test.ts`
- Modify: `tests/library.test.ts`

- [ ] **Step 1: Write failing cache and ownership tests**

Test that page 1 and page 2 create separate AniList calls, identical page-2 calls coalesce, and text search omits season/year. Add a two-user library test:

```ts
assert.deepEqual(
  listOwnedProgressByAniListIds(database, "user-a", [101, 202]),
  new Map([[101, { currentEpisode: 6, status: "WATCHING" }]]),
);
```

User B's row for AniList ID 202 must not appear.

- [ ] **Step 2: Run the tests and confirm missing page and lookup support**

Run: `npx tsx --test tests/catalog-filters.test.ts tests/library.test.ts`

Expected: FAIL on the new page result and owner lookup contracts.

- [ ] **Step 3: Implement public paging and private enrichment**

Change the Discover result to:

```ts
type DiscoverPage = {
  results: AnimeSnapshot[];
  hasNextPage: boolean;
};
```

Include `page` in the cache key and call `searchAnimePage` with `perPage: 24`. Cache only this public result. Add:

```ts
export function listOwnedProgressByAniListIds(
  database: Database.Database,
  userId: string,
  anilistIds: readonly number[],
): Map<number, { currentEpisode: number; status: WatchStatus }>;
```

Return an empty map without SQL for an empty input. Build bounded placeholders from the 24 server-controlled IDs and scope the query with `ua.user_id = ?`.

- [ ] **Step 4: Run data tests**

Run: `npx tsx --test tests/catalog-filters.test.ts tests/library.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add lib/discover.ts lib/library.ts tests/catalog-filters.test.ts tests/library.test.ts
git commit -m "feat: enrich discovery with private progress"
```

### Task 4: Add the authenticated pagination endpoint

**Files:**
- Create: `app/api/discover/route.ts`
- Create: `tests/discover-pagination.test.ts`

- [ ] **Step 1: Write failing endpoint contract tests**

Use source-contract assertions consistent with the existing test suite:

```ts
assert.match(source, /await requireUser\(\)/);
assert.match(source, /parseDiscoverQuery/);
assert.match(source, /loadDiscoverResults/);
assert.match(source, /listOwnedProgressByAniListIds/);
assert.doesNotMatch(source, /searchParams\.get\("userId"\)/);
```

Add pure serialization tests for a result with and without owner progress so the JSON shape contains no user identity or private note.

- [ ] **Step 2: Run and confirm the route is missing**

Run: `npx tsx --test tests/discover-pagination.test.ts`

Expected: FAIL because `app/api/discover/route.ts` does not exist.

- [ ] **Step 3: Implement the GET handler**

The handler must:

```ts
const user = await requireUser();
const parsed = parseDiscoverQuery(searchParamsToRawQuery(request.nextUrl.searchParams));
if (!parsed.ok) return Response.json({ error: parsed.message }, { status: 400 });
const page = await loadDiscoverResults(parsed.value);
if (!page.ok) return Response.json({ error: page.message }, { status: 503 });
```

Implement `searchParamsToRawQuery` by iterating `searchParams.keys()` and returning a string for one value or a string array for repeated values, so the parser can reject duplicates. Read progress with the authenticated `user.id`, merge by AniList ID, and return `{ results, hasNextPage }`. Do not serialize user IDs, notes, scores, account data, or tokens.

- [ ] **Step 4: Run endpoint, privacy, lint, and type checks**

Run:

```powershell
npx tsx --test tests/discover-pagination.test.ts tests/detail-profile-ui.test.ts
npm run lint
npx tsc --noEmit
```

Expected: all commands exit 0.

- [ ] **Step 5: Commit**

```powershell
git add app/api/discover/route.ts tests/discover-pagination.test.ts
git commit -m "feat: add discover pagination endpoint"
```

### Task 5: Build the infinite poster grid

**Files:**
- Create: `app/components/discover-grid.tsx`
- Create: `app/components/discover-poster.tsx`
- Modify: `app/(app)/discover/page.tsx`
- Modify: `app/globals.css`
- Modify: `tests/catalog-ui.test.ts`
- Modify: `tests/cinema-noir-ui.test.ts`

- [ ] **Step 1: Write failing infinite-grid and badge assertions**

Assert these contracts:

```ts
assert.match(grid, /IntersectionObserver/);
assert.match(grid, /new Map\(.*anilistId/s);
assert.match(grid, /aria-live="polite"/);
assert.match(grid, /ลองโหลดอีกครั้ง/);
assert.match(poster, /private-progress-badge/);
assert.match(poster, /formatAiringProgress/);
assert.match(page, /<DiscoverGrid/);
```

Add unit cases for `formatAiringProgress`: releasing episode 12 means 11 aired, finished 12 means `12/12`, and unknown next episode has no guessed count.

- [ ] **Step 2: Run UI tests and confirm components are missing**

Run: `npx tsx --test tests/catalog-ui.test.ts tests/cinema-noir-ui.test.ts`

Expected: FAIL on missing grid, poster, and labels.

- [ ] **Step 3: Implement the poster and formatter**

Create one poster component that retains safe `Image`, stable AniList ID keys, metadata, and `AddAnimeButton`. Export a pure formatter:

```ts
export function formatAiringProgress(anime: AnimeSnapshot): string {
  if (anime.airingStatus === "RELEASING" && anime.nextAiringEpisode)
    return `กำลังฉาย · ออกแล้ว ${anime.nextAiringEpisode - 1}/${anime.totalEpisodes ?? "?"} ตอน`;
  if (anime.airingStatus === "FINISHED" && anime.totalEpisodes !== null)
    return `จบแล้ว · ${anime.totalEpisodes}/${anime.totalEpisodes} ตอน`;
  return airingStatusLabels[anime.airingStatus ?? ""] ?? "สถานะกำลังอัปเดต";
}
```

Render `ดูถึง currentEpisode/total` only when owner progress exists.

- [ ] **Step 4: Implement locked infinite loading**

`DiscoverGrid` receives the first page and a serialized query. Keep `items`, `nextPage`, `hasNextPage`, `loading`, and `error`. Observe one sentinel. Before fetching, return when loading or finished. Fetch `/api/discover` with `URLSearchParams`, merge through a Map keyed by `anilistId`, and expose retry for the same page. Disconnect the observer during cleanup.

- [ ] **Step 5: Compose and style the first page**

The Server Component loads page 1, enriches owner progress, and passes it to `DiscoverGrid`. Add CSS for the coral top badge, lower airing line, centered loading/retry/end row, visible focus, reduced motion, and existing 4/2/1 poster breakpoints.

- [ ] **Step 6: Run UI, lint, and type checks**

Run:

```powershell
npx tsx --test tests/catalog-ui.test.ts tests/cinema-noir-ui.test.ts tests/discover-pagination.test.ts
npm run lint
npx tsc --noEmit
```

Expected: all commands exit 0.

- [ ] **Step 7: Commit**

```powershell
git add 'app/(app)/discover/page.tsx' app/components/discover-grid.tsx app/components/discover-poster.tsx app/globals.css tests/catalog-ui.test.ts tests/cinema-noir-ui.test.ts
git commit -m "feat: add infinite anime discovery grid"
```

### Task 6: Complete automated and browser verification

**Files:**
- Modify only when a verified defect requires it: Discover presentation files and their focused tests.

- [ ] **Step 1: Run complete automated verification**

Run:

```powershell
npm test
npm run lint
npx tsc --noEmit
npm run build
git diff --check
```

Expected: every command exits 0.

- [ ] **Step 2: Start the isolated QA app**

```powershell
$env:DATABASE_PATH='./data/discover-qa.sqlite'
$env:BETTER_AUTH_URL='http://localhost:3100'
$env:BETTER_AUTH_SECRET='discover-qa-secret-0123456789-abcdefghijklmnopqrstuvwxyz'
npm run db:migrate
npm run dev -- -p 3100
```

- [ ] **Step 3: Verify real browser behavior**

Create a QA account, then verify:

- `/discover` starts with all-season releasing anime.
- Scrolling loads at least page 2 without duplicates.
- All seasons and one specific season reset the grid.
- A title search returns matches outside the selected season/year.
- A saved title shows private progress; an unsaved title does not.
- Releasing and finished badges use the approved copy.
- A simulated page failure retains loaded cards and exposes retry.
- Desktop and 375px have one `h1`, no overflow, 44px controls, visible focus, and no console errors.

- [ ] **Step 4: Fix only browser-confirmed defects with red-green tests**

For each defect, add one focused failing assertion to the nearest test, run it red, make the smallest presentation or pagination fix, and rerun it green. Do not change auth, ownership, notes, scores, or database schema.

- [ ] **Step 5: Run final verification and commit polish if needed**

```powershell
npm test
npm run lint
npx tsc --noEmit
npm run build
git diff --check
git status --short
```

If Step 4 changed files:

```powershell
git add app lib tests
git commit -m "fix: polish infinite anime discovery"
```

If Step 4 found no defect, create no commit.

## Completion check

- Discover no longer stops at the first 24 titles.
- The default view shows all currently releasing anime without a season limit.
- Text search ignores season and year.
- Infinite scroll prevents overlapping requests, deduplicates results, retries failures, and stops at the end.
- Poster cards separate public airing progress from owner-only watch progress.
- Public caches contain no private user data.
- Tests, lint, TypeScript, build, desktop QA, and 375px QA pass.
