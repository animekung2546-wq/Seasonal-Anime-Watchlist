# Discover Infinite Search Design

## Goal

Expand Discover from a fixed 24-title seasonal sample into an infinite AniList catalog. The default view shows anime airing now across all seasons. A title search searches the full AniList anime catalog. Poster cards show AniList airing progress and, for saved titles, the signed-in user's private watch progress.

## Scope

This change covers Discover queries, pagination, filters, poster badges, loading states, and tests. It keeps existing add-to-library behavior, authentication, ownership rules, routes outside Discover, and the Cinema Noir visual system.

## Query Behavior

The default request uses AniList status `RELEASING` without season or year. The season control offers All seasons, Winter, Spring, Summer, and Fall. Year remains optional.

When `search` contains text, the server omits season, year, and the default `RELEASING` status from the AniList request. Explicit format and airing-status filters still apply. Clearing the search restores the selected season and year rules. Changing any query field starts at page 1.

Each request carries a validated positive page number. AniList returns a bounded page plus `pageInfo.hasNextPage`. The UI loads the next page when an intersection sentinel enters the viewport. It stops after `hasNextPage` becomes false.

## AniList Data

The search query requests:

- `pageInfo.hasNextPage`
- media identity, titles, cover, total episodes, season, year, format, and status
- `nextAiringEpisode.episode`

For a releasing title, `nextAiringEpisode.episode - 1` is the number of episodes already aired. The value stays unknown when AniList omits the field. Finished titles use the known total as their aired count. The server does not infer counts for unreleased, cancelled, or hiatus titles.

The AniList client validates page metadata and the optional next-airing episode at runtime. It keeps the existing 8-second timeout and normalized error.

## Server Boundaries

The initial Discover page remains a Server Component. A same-origin authenticated Route Handler serves later pages. The handler validates query fields and never accepts a user ID.

For each result page, the server queries saved entries by the authenticated user ID and returned AniList IDs. It attaches only that user's current episode and watch status. Unsaved results receive no private progress.

Cache keys include normalized search, effective filters, and page. The per-process TTL cache stays bounded. In-flight requests with the same key coalesce. A failed request does not enter the cache.

## Client Behavior

A focused client component owns accumulated result pages and the intersection sentinel. It prevents overlapping requests and deduplicates media by AniList ID. When URL filters change, the Server Component supplies a new first page and resets the client list.

The component shows one of three terminal rows:

- loading the next page
- retry after a page request fails
- all results loaded

A failed next page leaves every loaded card visible. The retry action requests the same page.

## Poster Presentation

Poster cards follow the approved split hierarchy:

- A coral badge at the top shows private progress, such as `ดูถึง 6/12`, only for a saved title.
- Airing metadata stays in the lower information area.

Airing copy follows these rules:

- Releasing with known count: `กำลังฉาย · ออกแล้ว 11/12 ตอน`
- Releasing without known count: `กำลังฉาย`
- Finished with known total: `จบแล้ว · 12/12 ตอน`
- Not yet released, hiatus, or cancelled: show the Thai status without an episode guess

Saved titles remain visibly marked as in the library. Unsaved titles retain the existing add action. The layout keeps 44px controls, visible focus, reduced-motion behavior, and no horizontal overflow at 375px.

## Validation and Privacy

The Route Handler requires a valid session. It allowlists season, format, and airing status, limits search length, and rejects malformed or repeated page values. The server caps `perPage`; the client cannot raise it.

Private watch progress never enters a shared cache or AniList response cache. The server performs the owner-scoped database lookup after it receives the cached public AniList page.

## Testing

Automated tests cover:

- AniList page variables, `hasNextPage`, and next-airing validation
- default all-season releasing query
- optional All seasons and year behavior
- title search omitting season and year
- cache separation by page and filter
- authenticated pagination and rejected query input
- owner-only progress enrichment
- deduplication, request locking, retry, and end-of-results states
- Thai airing labels and private progress badges

Browser QA covers initial loading, automatic next-page loading, filter resets, full-catalog search, retry, saved-title badges, desktop and 375px layouts, keyboard focus, touch targets, overflow, and console errors.

## Out of Scope

This change does not add full-catalog prefetching, a third-party search index, a shared cache, virtualized grids, or multiple-server support. Add those only after measured traffic or rendering cost requires them.
