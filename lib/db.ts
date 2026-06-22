import "server-only";
import Database from "better-sqlite3";

const globalDb = globalThis as typeof globalThis & {
  animeDb?: Database.Database;
};

export const db =
  globalDb.animeDb ??
  new Database(process.env.DATABASE_PATH ?? "./data/anime.sqlite");

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

if (process.env.NODE_ENV !== "production") {
  globalDb.animeDb = db;
}
