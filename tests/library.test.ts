import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";

import type { AnimeSnapshot } from "../lib/anilist";
import {
  addAnime,
  getAnimeDetail,
  getRatingAggregate,
  listLibrary,
  listWatching,
  updatePrivateNote,
  updateProgress,
  updateScore,
  updateStatus,
  listOwnedProgressByAniListIds,
} from "../lib/library";

const snapshot: AnimeSnapshot = {
  anilistId: 154587,
  titleRomaji: "Sousou no Frieren",
  titleEnglish: "Frieren",
  titleNative: null,
  coverImageUrl: "https://img.example/frieren.jpg",
  totalEpisodes: 28,
  season: "FALL",
  seasonYear: 2023,
  format: "TV",
  airingStatus: "FINISHED",
  nextAiringEpisode: null,
};

test("owned progress is scoped by user and AniList id", () => {
  const f = fixture();
  try {
    const a = addAnime(f.database, "user-a", { ...snapshot, anilistId: 101 });
    const other = { ...snapshot, anilistId: 202, titleRomaji: "Other" };
    addAnime(f.database, "user-b", other);
    updateProgress(f.database, "user-a", a.id, 3);
    updateStatus(f.database, "user-a", a.id, "WATCHING");
    assert.deepEqual(listOwnedProgressByAniListIds(f.database, "user-a", [101, 202]), new Map([
      [101, { currentEpisode: 3, status: "WATCHING" }],
    ]));
    assert.deepEqual(listOwnedProgressByAniListIds(f.database, "user-a", []), new Map());
  } finally { f.close(); }
});

test("owned progress rejects more than one discover page of unique ids", () => {
  const f = fixture();
  try {
    assert.throws(
      () => listOwnedProgressByAniListIds(f.database, "user-a", Array.from({ length: 25 }, (_, index) => index + 1)),
      /at most 24 AniList IDs/,
    );
  } finally { f.close(); }
});

function fixture() {
  const dir = mkdtempSync(path.join(tmpdir(), "library-"));
  const file = path.join(dir, "test.sqlite");
  execFileSync(process.execPath, ["scripts/migrate.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_PATH: file },
  });
  const database = new Database(file);
  database.pragma("foreign_keys = ON");
  const insertUser = database.prepare(`INSERT INTO "user"
    (id,name,email,emailVerified,createdAt,updatedAt) VALUES (?,?,?,?,?,?)`);
  for (const id of ["user-a", "user-b", "user-c"]) {
    insertUser.run(id, id, `${id}@example.test`, 1, Date.now(), Date.now());
  }
  return {
    database,
    close() {
      database.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test("duplicate adds refresh one anime and preserve one user row identity", () => {
  const f = fixture();
  try {
    const first = addAnime(f.database, "user-a", snapshot);
    const second = addAnime(f.database, "user-a", {
      ...snapshot,
      titleEnglish: "Frieren: Beyond Journey's End",
    });
    assert.equal(second.id, first.id);
    assert.equal(second.animeId, first.animeId);
    assert.equal(listLibrary(f.database, "user-a").length, 1);
    assert.deepEqual(
      f.database.prepare("SELECT COUNT(*) AS count FROM anime").get(),
      { count: 1 },
    );
    assert.equal(
      getAnimeDetail(f.database, "user-a", first.animeId)?.titleEnglish,
      "Frieren: Beyond Journey's End",
    );
  } finally {
    f.close();
  }
});

test("the same anime has separate private rows for separate users", () => {
  const f = fixture();
  try {
    const a = addAnime(f.database, "user-a", snapshot);
    const b = addAnime(f.database, "user-b", snapshot);
    assert.equal(a.animeId, b.animeId);
    assert.notEqual(a.id, b.id);
    assert.equal(listLibrary(f.database, "user-a").length, 1);
    assert.equal(listLibrary(f.database, "user-b").length, 1);
  } finally {
    f.close();
  }
});

test("failed user row insertion rolls back the anime upsert", () => {
  const f = fixture();
  try {
    assert.throws(() => addAnime(f.database, "missing-user", snapshot));
    assert.deepEqual(
      f.database.prepare("SELECT COUNT(*) AS count FROM anime").get(),
      { count: 0 },
    );
  } finally {
    f.close();
  }
});

test("all private reads and mutations deny another user", () => {
  const f = fixture();
  try {
    const item = addAnime(f.database, "user-a", snapshot);
    assert.equal(getAnimeDetail(f.database, "user-b", item.animeId), null);
    assert.deepEqual(listWatching(f.database, "user-b"), []);
    assert.deepEqual(listLibrary(f.database, "user-b"), []);
    const original = getAnimeDetail(f.database, "user-a", item.animeId);
    assert.ok(original);
    const assertOwnerUnchanged = () => {
      const current = getAnimeDetail(f.database, "user-a", item.animeId);
      assert.ok(current);
      assert.deepEqual(
        {
          status: current.status,
          currentEpisode: current.currentEpisode,
          score: current.score,
          privateNote: current.privateNote,
          updatedAt: current.updatedAt,
        },
        {
          status: original.status,
          currentEpisode: original.currentEpisode,
          score: original.score,
          privateNote: original.privateNote,
          updatedAt: original.updatedAt,
        },
      );
    };
    assert.throws(() => updateProgress(f.database, "user-b", item.id, 3), /Not found/);
    assertOwnerUnchanged();
    assert.throws(() => updateStatus(f.database, "user-b", item.id, "WATCHING"), /Not found/);
    assertOwnerUnchanged();
    assert.throws(() => updateScore(f.database, "user-b", item.id, 8), /Not found/);
    assertOwnerUnchanged();
    assert.throws(() => updatePrivateNote(f.database, "user-b", item.id, "private"), /Not found/);
    assertOwnerUnchanged();
  } finally {
    f.close();
  }
});

test("progress validates integer episode bounds from the stored anime", () => {
  const f = fixture();
  try {
    const item = addAnime(f.database, "user-a", snapshot);
    updateProgress(f.database, "user-a", item.id, 28);
    assert.equal(getAnimeDetail(f.database, "user-a", item.animeId)?.currentEpisode, 28);
    assert.throws(() => updateProgress(f.database, "user-a", item.id, 29), /Episode/);
    assert.throws(() => updateProgress(f.database, "user-a", item.id, 1.5), /Episode/);
  } finally {
    f.close();
  }
});

test("score, exact statuses, and private note limit are enforced", () => {
  const f = fixture();
  try {
    const item = addAnime(f.database, "user-a", snapshot);
    updateScore(f.database, "user-a", item.id, 10);
    updateScore(f.database, "user-a", item.id, null);
    assert.throws(() => updateScore(f.database, "user-a", item.id, 0), /Score/);
    assert.throws(() => updateStatus(f.database, "user-a", item.id, "watching"), /status/i);
    updateStatus(f.database, "user-a", item.id, "WATCHING");
    updatePrivateNote(f.database, "user-a", item.id, "<b>plain private text</b>");
    assert.equal(getAnimeDetail(f.database, "user-a", item.animeId)?.privateNote, "<b>plain private text</b>");
    updatePrivateNote(f.database, "user-a", item.id, null);
    assert.throws(() => updatePrivateNote(f.database, "user-a", item.id, "x".repeat(10_001)), /10,000/);
  } finally {
    f.close();
  }
});

test("aggregate exposes only average and count and ignores null scores", () => {
  const f = fixture();
  try {
    const a = addAnime(f.database, "user-a", snapshot);
    const b = addAnime(f.database, "user-b", snapshot);
    addAnime(f.database, "user-c", snapshot);
    updateScore(f.database, "user-a", a.id, 10);
    updateScore(f.database, "user-b", b.id, 8);
    assert.deepEqual(getRatingAggregate(f.database, a.animeId), { average: 9, count: 2 });
    const plan = f.database.prepare(`EXPLAIN QUERY PLAN
      SELECT AVG(score), COUNT(score) FROM user_anime
      WHERE anime_id = ? AND score IS NOT NULL`).all(a.animeId) as { detail: string }[];
    assert.ok(plan.some(({ detail }) => detail.includes("user_anime_anime_ratings")));
  } finally {
    f.close();
  }
});

test("library filters status, season, and year while watching lists only watching", () => {
  const f = fixture();
  try {
    const fall = addAnime(f.database, "user-a", snapshot);
    const spring = addAnime(f.database, "user-a", {
      ...snapshot,
      anilistId: 1,
      titleRomaji: "Spring Show",
      season: "SPRING",
      seasonYear: 2024,
    });
    updateStatus(f.database, "user-a", fall.id, "WATCHING");
    updateStatus(f.database, "user-a", spring.id, "COMPLETED");
    assert.deepEqual(listWatching(f.database, "user-a").map((row) => row.id), [fall.id]);
    assert.deepEqual(listLibrary(f.database, "user-a", { status: "COMPLETED" }).map((row) => row.id), [spring.id]);
    assert.deepEqual(listLibrary(f.database, "user-a", { season: "FALL", year: 2023 }).map((row) => row.id), [fall.id]);
  } finally {
    f.close();
  }
});
