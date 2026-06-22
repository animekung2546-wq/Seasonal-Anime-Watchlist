import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";

const file = process.env.DATABASE_PATH ?? "./data/anime.sqlite";
mkdirSync(path.dirname(path.resolve(file)), { recursive: true });

const db = new Database(file);

try {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS anime (
        id TEXT PRIMARY KEY,
        anilist_id INTEGER NOT NULL UNIQUE,
        title_romaji TEXT NOT NULL,
        title_english TEXT,
        title_native TEXT,
        cover_image_url TEXT,
        total_episodes INTEGER,
        season TEXT,
        season_year INTEGER,
        format TEXT,
        airing_status TEXT,
        synced_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS user_anime (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        anime_id TEXT NOT NULL REFERENCES anime(id) ON DELETE CASCADE,
        status TEXT NOT NULL CHECK(status IN ('PLANNING', 'WATCHING', 'COMPLETED', 'ON_HOLD', 'DROPPED')),
        current_episode INTEGER NOT NULL DEFAULT 0 CHECK(current_episode >= 0),
        score INTEGER CHECK(score BETWEEN 1 AND 10),
        private_note TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(user_id, anime_id)
      );

      CREATE INDEX IF NOT EXISTS user_anime_user_status
        ON user_anime(user_id, status);
    `);
  })();
} finally {
  db.close();
}
