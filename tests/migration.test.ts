import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";

test("migration creates anime and user_anime constraints", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "anime-db-"));
  const file = path.join(dir, "test.sqlite");
  let db: Database.Database | undefined;

  try {
    execFileSync(process.execPath, ["scripts/migrate.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_PATH: file },
    });

    db = new Database(file);
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as { name: string }[];
    assert.ok(tables.some(({ name }) => name === "anime"));
    assert.ok(tables.some(({ name }) => name === "user_anime"));

    db.prepare(`INSERT INTO anime
      (id, anilist_id, title_romaji, synced_at)
      VALUES ('anime-1', 1, 'Test Anime', 0)`).run();

    const insertUserAnime = db.prepare(`INSERT INTO user_anime
      (id, user_id, anime_id, status, current_episode, score, created_at, updated_at)
      VALUES (?, 'user-1', 'anime-1', ?, ?, ?, 0, 0)`);

    assert.throws(() => insertUserAnime.run("invalid-status", "INVALID", 0, null));
    assert.throws(() => insertUserAnime.run("negative-episode", "WATCHING", -1, null));
    assert.throws(() => insertUserAnime.run("low-score", "WATCHING", 0, 0));
    assert.throws(() => insertUserAnime.run("high-score", "WATCHING", 0, 11));
    assert.doesNotThrow(() => insertUserAnime.run("valid", "WATCHING", 0, null));
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
