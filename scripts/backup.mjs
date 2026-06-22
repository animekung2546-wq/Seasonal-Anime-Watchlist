import Database from "better-sqlite3";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const source = path.resolve(process.argv[2] ?? process.env.DATABASE_PATH ?? "./data/anime.sqlite");
const destinationDir = path.resolve(process.argv[3] ?? process.env.BACKUP_DIR ?? "./backups");

if (!existsSync(source)) {
  throw new Error(`Database does not exist: ${source}`);
}

mkdirSync(destinationDir, { recursive: true });
const timestamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
const destination = path.join(destinationDir, `anime-${timestamp}.sqlite`);
const db = new Database(source, { readonly: true, fileMustExist: true });

try {
  await db.backup(destination);
  console.log(destination);
} finally {
  db.close();
}
