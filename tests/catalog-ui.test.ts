import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const files = {
  discover: new URL("../app/(app)/discover/page.tsx", import.meta.url),
  discoverForm: new URL("../app/components/discover-form.tsx", import.meta.url),
  library: new URL("../app/(app)/library/page.tsx", import.meta.url),
  add: new URL("../app/components/add-anime-button.tsx", import.meta.url),
  grid: new URL("../app/components/discover-grid.tsx", import.meta.url),
  poster: new URL("../app/components/discover-poster.tsx", import.meta.url),
};

test("discover form persists supported format and airing status filters", () => {
  const source = readFileSync(files.discoverForm, "utf8");
  assert.match(source, /name="format"/);
  assert.match(source, /name="airingStatus"/);
  for (const value of ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC"]) {
    assert.match(source, new RegExp(`\\b${value}\\b`));
  }
  for (const value of ["FINISHED", "RELEASING", "NOT_YET_RELEASED", "CANCELLED", "HIATUS"]) {
    assert.match(source, new RegExp(`\\b${value}\\b`));
  }
  assert.match(source, /defaultValue=\{format\}/);
  assert.match(source, /defaultValue=\{selectedAiringStatus\}/);
  assert.match(source, /<option value="DEFAULT">[^<]+<\/option>/);
  assert.match(source, /airingStatusMode/);
});

test("discover uses an accessible infinite grid with retry and deduplication", () => {
  const page = readFileSync(files.discover, "utf8");
  const grid = readFileSync(files.grid, "utf8");
  const client = readFileSync(new URL("../lib/discover-client.ts", import.meta.url), "utf8");
  assert.match(page, /<DiscoverGrid/);
  assert.match(grid, /IntersectionObserver/);
  assert.match(client, /new Map/);
  assert.match(grid, /anilistId/);
  assert.match(grid, /aria-live="polite"/);
  assert.match(grid, /ลองโหลดอีกครั้ง/);
});

test("discover posters distinguish private progress from airing metadata", () => {
  const poster = readFileSync(files.poster, "utf8");
  assert.match(poster, /private-progress-badge/);
  assert.match(poster, /formatAiringProgress/);
  assert.match(poster, /AddAnimeButton/);
});

test("private catalog pages authenticate and await Next 16 search parameters", () => {
  for (const file of [files.discover, files.library]) {
    assert.equal(existsSync(file), true);
    const source = readFileSync(file, "utf8");
    assert.match(source, /await requireUser\(\)/);
    assert.match(source, /await searchParams/);
  }
});

test("discover additions expose action pending and result states", () => {
  assert.equal(existsSync(files.add), true);
  const source = readFileSync(files.add, "utf8");
  assert.match(source, /useActionState/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /disabled=\{pending \|\| state\.kind === "success"\}/);
});

test("invalid catalog filters retain a visible correction path", () => {
  for (const file of [files.discover, files.library]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /parsed\.message/);
    assert.match(source, /href="\/(discover|library)"/);
  }
});

test("invalid discover filters return before AniList is fetched", () => {
  const source = readFileSync(files.discover, "utf8");
  assert.ok(source.indexOf("if (!parsed.ok)") < source.indexOf("loadDiscoverResults("));
});
