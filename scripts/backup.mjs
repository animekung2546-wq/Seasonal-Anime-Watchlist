import Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import { existsSync, linkSync, mkdirSync, rmSync, unlinkSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function cleanPartial(partial) {
  for (const file of [partial, `${partial}-wal`, `${partial}-shm`]) {
    rmSync(file, { force: true });
  }
}

export function publishBackup(partial, destination) {
  linkSync(partial, destination);
  unlinkSync(partial);
}

export function publishVerifiedBackup(partial, destination) {
  let completed;
  try {
    completed = new Database(partial, { readonly: true, fileMustExist: true });
    const result = completed.pragma("integrity_check", { simple: true });
    if (result !== "ok") throw new Error(`Backup integrity check failed: ${String(result)}`);
    completed.close();
    completed = undefined;
    rmSync(`${partial}-wal`, { force: true });
    rmSync(`${partial}-shm`, { force: true });
    publishBackup(partial, destination);
  } catch (error) {
    completed?.close();
    cleanPartial(partial);
    throw error;
  }
}

async function run() {
  const source = path.resolve(process.argv[2] ?? process.env.DATABASE_PATH ?? "./data/anime.sqlite");
  const destinationDir = path.resolve(process.argv[3] ?? process.env.BACKUP_DIR ?? "./backups");

  if (!existsSync(source)) throw new Error(`Database does not exist: ${source}`);

  mkdirSync(destinationDir, { recursive: true });
  const timestamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
  const suffix = randomBytes(12).toString("hex");
  const destination = path.join(destinationDir, `anime-${timestamp}-${suffix}.sqlite`);
  const partial = path.join(destinationDir, `.partial-${suffix}`);
  if (destination === source || partial === source) {
    throw new Error("Backup destination must differ from the live database");
  }

  let sourceDb;
  try {
    sourceDb = new Database(source, { readonly: true, fileMustExist: true });
    await sourceDb.backup(partial);
    sourceDb.close();
    sourceDb = undefined;
    publishVerifiedBackup(partial, destination);
    console.log(destination);
  } catch (error) {
    sourceDb?.close();
    cleanPartial(partial);
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await run();
}
