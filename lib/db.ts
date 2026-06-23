import "server-only";
import Database from "better-sqlite3";

import { createDatabaseGetter } from "./db-runtime";

const globalDb = globalThis as typeof globalThis & {
  animeDb?: Database.Database;
};

export const getDb = createDatabaseGetter(() => {
  const database =
    globalDb.animeDb ??
    new Database(process.env.DATABASE_PATH ?? "./data/anime.sqlite");

  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");

  if (process.env.NODE_ENV !== "production") {
    globalDb.animeDb = database;
  }

  return database;
});
