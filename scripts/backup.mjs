import Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, rmSync } from "node:fs";
import path from "node:path";

const source = path.resolve(process.argv[2] ?? process.env.DATABASE_PATH ?? "./data/anime.sqlite");
const destinationDir = path.resolve(process.argv[3] ?? process.env.BACKUP_DIR ?? "./backups");

if (!existsSync(source)) {
  throw new Error(`Database does not exist: ${source}`);
}

mkdirSync(destinationDir, { recursive: true });
const timestamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
let destination;
for (let attempt = 0; attempt < 10; attempt += 1) {
  const candidate = path.join(
    destinationDir,
    `anime-${timestamp}-${randomBytes(12).toString("hex")}.sqlite`,
  );
  if (candidate === source) throw new Error("Backup destination must differ from the live database");
  try {
    closeSync(openSync(candidate, "wx"));
    destination = candidate;
    break;
  } catch (error) {
    if (!(error instanceof Error) || !Reflect.has(error, "code") || error.code !== "EEXIST") throw error;
  }
}
if (!destination) throw new Error("Could not reserve a unique backup destination");
const db = new Database(source, { readonly: true, fileMustExist: true });

try {
  await db.backup(destination);
  console.log(destination);
} catch (error) {
  rmSync(destination, { force: true });
  throw error;
} finally {
  db.close();
}
