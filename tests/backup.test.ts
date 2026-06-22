import assert from "node:assert/strict";
import { execFile, execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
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

test("online backup captures a committed WAL record while the writer remains open", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "anime-backup-"));
  const liveFile = path.join(dir, "live", "anime.sqlite");
  const backupDir = path.join(dir, "off-volume");
  const restoredFile = path.join(dir, "restored.sqlite");
  let liveDb: Database.Database | undefined;
  let restoredDb: Database.Database | undefined;

  try {
    runScript("scripts/migrate.mjs", { DATABASE_PATH: liveFile });
    liveDb = new Database(liveFile);
    liveDb.pragma("journal_mode = WAL");
    liveDb.pragma("wal_autocheckpoint = 0");
    liveDb.prepare(`INSERT INTO anime
      (id, anilist_id, title_romaji, synced_at)
      VALUES ('anime-backup', 100, 'Backup Test', 0)`).run();
    assert.equal(existsSync(`${liveFile}-wal`), true);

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
    restoredDb = new Database(restoredFile, { readonly: true });
    const anime = restoredDb.prepare("SELECT title_romaji FROM anime WHERE id = ?").get("anime-backup") as
      | { title_romaji: string }
      | undefined;
    assert.equal(anime?.title_romaji, "Backup Test");
    assert.ok(
      restoredDb.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'session'").get(),
    );
  } finally {
    restoredDb?.close();
    liveDb?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("parallel backups use unique unpredictable destination names", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "anime-backup-parallel-"));
  const liveFile = path.join(dir, "anime.sqlite");
  const backupDir = path.join(dir, "backups");

  try {
    runScript("scripts/migrate.mjs", { DATABASE_PATH: liveFile });
    const backups = await Promise.all(
      Array.from({ length: 4 }, () =>
        new Promise<string>((resolve, reject) => {
          execFile(
            process.execPath,
            ["scripts/backup.mjs"],
            {
              cwd: process.cwd(),
              env: { ...process.env, DATABASE_PATH: liveFile, BACKUP_DIR: backupDir },
              encoding: "utf8",
            },
            (error, stdout) => (error ? reject(error) : resolve(stdout.trim())),
          );
        }),
      ),
    );
    assert.equal(new Set(backups).size, 4);
    for (const backup of backups) {
      assert.match(path.basename(backup), /^anime-.*-[a-f0-9]{24}\.sqlite$/);
      assert.equal(existsSync(backup), true);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("restore drill preserves the stopped database set and removes stale sidecars", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "anime-restore-"));
  const liveFile = path.join(dir, "live", "anime.sqlite");
  const backupDir = path.join(dir, "backups");
  const preservedDir = path.join(dir, "preserved");
  let db: Database.Database | undefined;

  try {
    runScript("scripts/migrate.mjs", { DATABASE_PATH: liveFile });
    db = new Database(liveFile);
    db.prepare(`INSERT INTO anime
      (id, anilist_id, title_romaji, synced_at)
      VALUES ('restore-me', 101, 'Restore Drill', 0)`).run();
    db.close();
    db = undefined;
    const backupFile = runScript("scripts/backup.mjs", {
      DATABASE_PATH: liveFile,
      BACKUP_DIR: backupDir,
    }).trim();

    writeFileSync(`${liveFile}-wal`, "stale");
    writeFileSync(`${liveFile}-shm`, "stale");
    mkdirSync(preservedDir);
    for (const file of [liveFile, `${liveFile}-wal`, `${liveFile}-shm`]) {
      if (existsSync(file)) renameSync(file, path.join(preservedDir, path.basename(file)));
    }
    copyFileSync(backupFile, liveFile);
    assert.equal(existsSync(`${liveFile}-wal`), false);
    assert.equal(existsSync(`${liveFile}-shm`), false);

    runScript("scripts/migrate.mjs", { DATABASE_PATH: liveFile });
    db = new Database(liveFile, { readonly: true });
    assert.ok(db.prepare("SELECT id FROM anime WHERE id = 'restore-me'").get());
    assert.deepEqual(
      readdirSync(preservedDir).sort(),
      ["anime.sqlite", "anime.sqlite-shm", "anime.sqlite-wal"],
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
