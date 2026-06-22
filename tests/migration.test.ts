import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";

function runMigration(file: string) {
  execFileSync(process.execPath, ["scripts/migrate.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_PATH: file },
    stdio: "pipe",
  });
}

test("migration creates anime and user_anime constraints", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "anime-db-"));
  const file = path.join(dir, "test.sqlite");
  let db: Database.Database | undefined;

  try {
    runMigration(file);
    runMigration(file);

    db = new Database(file);
    db.pragma("foreign_keys = ON");
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as { name: string }[];
    assert.ok(tables.some(({ name }) => name === "anime"));
    assert.ok(tables.some(({ name }) => name === "user_anime"));
    const index = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = ?")
      .get("user_anime_user_status") as { name: string } | undefined;
    assert.equal(index?.name, "user_anime_user_status");
    const ratingIndex = db
      .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'index' AND name = ?")
      .get("user_anime_anime_ratings") as { name: string; sql: string } | undefined;
    assert.equal(ratingIndex?.name, "user_anime_anime_ratings");
    assert.match(ratingIndex?.sql ?? "", /ON user_anime\s*\(anime_id\)\s*WHERE score IS NOT NULL/i);

    db.prepare(`INSERT INTO anime
      (id, anilist_id, title_romaji, synced_at)
      VALUES ('anime-1', 1, 'Test Anime', 0)`).run();
    db.prepare(`INSERT INTO "user"
      (id, name, email, emailVerified, createdAt, updatedAt)
      VALUES ('user-1', 'Test User', 'user@example.com', 0, 0, 0)`).run();

    const insertUserAnime = db.prepare(`INSERT INTO user_anime
      (id, user_id, anime_id, status, current_episode, score, created_at, updated_at)
      VALUES (?, 'user-1', ?, ?, ?, ?, 0, 0)`);

    assert.throws(() => insertUserAnime.run("invalid-status", "anime-1", "INVALID", 0, null));
    assert.throws(() => insertUserAnime.run("negative-episode", "anime-1", "WATCHING", -1, null));
    assert.throws(() => insertUserAnime.run("low-score", "anime-1", "WATCHING", 0, 0));
    assert.throws(() => insertUserAnime.run("high-score", "anime-1", "WATCHING", 0, 11));
    assert.throws(() =>
      db?.prepare(`INSERT INTO user_anime
        (id, user_id, anime_id, status, current_episode, score, created_at, updated_at)
        VALUES ('orphan', 'user-1', 'missing', 'WATCHING', 0, NULL, 0, 0)`).run(),
    );
    assert.throws(() =>
      db?.prepare(`INSERT INTO user_anime
        (id, user_id, anime_id, status, current_episode, score, created_at, updated_at)
        VALUES ('missing-user', 'missing', 'anime-1', 'WATCHING', 0, NULL, 0, 0)`).run(),
    );
    assert.doesNotThrow(() => insertUserAnime.run("valid", "anime-1", "WATCHING", 0, null));
    assert.throws(() => insertUserAnime.run("duplicate", "anime-1", "WATCHING", 1, null));

    db.prepare("DELETE FROM anime WHERE id = 'anime-1'").run();
    const cascaded = db
      .prepare("SELECT id FROM user_anime WHERE id = 'valid'")
      .get();
    assert.equal(cascaded, undefined);

    db.prepare(`INSERT INTO anime
      (id, anilist_id, title_romaji, synced_at)
      VALUES ('anime-2', 2, 'Second Anime', 0)`).run();
    insertUserAnime.run("owned", "anime-2", "WATCHING", 0, null);
    db.prepare(`DELETE FROM "user" WHERE id = 'user-1'`).run();
    const userCascade = db
      .prepare("SELECT id FROM user_anime WHERE id = 'owned'")
      .get();
    assert.equal(userCascade, undefined);
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("migration reproducibly creates the Better Auth schema", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "auth-db-"));
  const file = path.join(dir, "test.sqlite");
  let db: Database.Database | undefined;

  try {
    runMigration(file);
    runMigration(file);

    db = new Database(file);
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as { name: string }[];
    const names = new Set(tables.map(({ name }) => name));

    for (const name of ["user", "session", "account", "verification"]) {
      assert.ok(names.has(name), `missing Better Auth table: ${name}`);
    }

    const accountColumns = db.prepare("PRAGMA table_info(account)").all() as {
      name: string;
    }[];
    assert.ok(accountColumns.some(({ name }) => name === "password"));

    const sessionIndexes = db
      .prepare("PRAGMA index_list(session)")
      .all() as { name: string }[];
    assert.ok(sessionIndexes.some(({ name }) => name === "session_userId_idx"));

    db.prepare(`INSERT INTO "user"
      (id, name, email, emailVerified, createdAt, updatedAt)
      VALUES ('account-user', 'Account User', 'account@example.com', 0, 0, 0)`).run();
    const insertAccount = db.prepare(`INSERT INTO account
      (id, accountId, providerId, userId, createdAt, updatedAt)
      VALUES (?, ?, ?, 'account-user', 0, 0)`);
    insertAccount.run("google-one", "external-1", "google");
    assert.throws(() => insertAccount.run("google-duplicate", "external-1", "google"));
    assert.doesNotThrow(() => insertAccount.run("github-same-account", "external-1", "github"));
    assert.doesNotThrow(() => insertAccount.run("google-other-account", "external-2", "google"));
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("migration rolls back all schema changes when a DDL statement fails", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "anime-db-"));
  const file = path.join(dir, "test.sqlite");
  let db: Database.Database | undefined;

  try {
    db = new Database(file);
    db.exec("CREATE TABLE user_anime (id TEXT PRIMARY KEY)");
    db.close();
    db = undefined;

    assert.throws(() => runMigration(file));

    db = new Database(file);
    const animeTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'anime'")
      .get();
    assert.equal(animeTable, undefined);
    const authTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'user'")
      .get();
    assert.equal(authTable, undefined);
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
