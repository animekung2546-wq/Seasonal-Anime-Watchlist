import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";

function runScript(script: string, environment: Record<string, string>) {
  return execFileSync(process.execPath, [script], {
    cwd: process.cwd(),
    env: { ...process.env, ...environment },
    encoding: "utf8",
  });
}

test("online backup restores a migrated database and its records", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "anime-backup-"));
  const liveFile = path.join(dir, "live", "anime.sqlite");
  const backupDir = path.join(dir, "off-volume");
  const restoredFile = path.join(dir, "restored.sqlite");
  let db: Database.Database | undefined;

  try {
    runScript("scripts/migrate.mjs", { DATABASE_PATH: liveFile });
    db = new Database(liveFile);
    db.prepare(`INSERT INTO anime
      (id, anilist_id, title_romaji, synced_at)
      VALUES ('anime-backup', 100, 'Backup Test', 0)`).run();
    db.close();
    db = undefined;

    const output = runScript("scripts/backup.mjs", {
      DATABASE_PATH: liveFile,
      BACKUP_DIR: backupDir,
    }).trim();
    const backups = readdirSync(backupDir).filter((name) => name.endsWith(".sqlite"));
    assert.equal(backups.length, 1);
    const backupFile = path.join(backupDir, backups[0]);
    assert.equal(output, backupFile);

    copyFileSync(backupFile, restoredFile);
    runScript("scripts/migrate.mjs", { DATABASE_PATH: restoredFile });
    db = new Database(restoredFile, { readonly: true });
    const anime = db.prepare("SELECT title_romaji FROM anime WHERE id = ?").get("anime-backup") as
      | { title_romaji: string }
      | undefined;
    assert.equal(anime?.title_romaji, "Backup Test");
    assert.ok(
      db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'session'").get(),
    );
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("backup fails when the live database is missing", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "anime-backup-missing-"));

  try {
    const result = spawnSync(process.execPath, ["scripts/backup.mjs"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_PATH: path.join(dir, "missing.sqlite"),
        BACKUP_DIR: path.join(dir, "backups"),
      },
      encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Database does not exist/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
