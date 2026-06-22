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
      -- This bootstrap schema matches pinned Better Auth 1.6.20. A Better Auth
      -- upgrade must ship a reviewed, versioned migration before deployment.
      CREATE TABLE IF NOT EXISTS "user" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "name" TEXT NOT NULL,
        "email" TEXT NOT NULL UNIQUE,
        "emailVerified" INTEGER NOT NULL,
        "image" TEXT,
        "createdAt" DATE NOT NULL,
        "updatedAt" DATE NOT NULL
      );

      CREATE TABLE IF NOT EXISTS "session" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "expiresAt" DATE NOT NULL,
        "token" TEXT NOT NULL UNIQUE,
        "createdAt" DATE NOT NULL,
        "updatedAt" DATE NOT NULL,
        "ipAddress" TEXT,
        "userAgent" TEXT,
        "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS "session_userId_idx" ON "session"("userId");

      CREATE TABLE IF NOT EXISTS "account" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "accountId" TEXT NOT NULL,
        "providerId" TEXT NOT NULL,
        "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "accessToken" TEXT,
        "refreshToken" TEXT,
        "idToken" TEXT,
        "accessTokenExpiresAt" DATE,
        "refreshTokenExpiresAt" DATE,
        "scope" TEXT,
        "password" TEXT,
        "createdAt" DATE NOT NULL,
        "updatedAt" DATE NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "account_userId_idx" ON "account"("userId");
      CREATE UNIQUE INDEX IF NOT EXISTS "account_provider_account_unique"
        ON "account"("providerId", "accountId");

      CREATE TABLE IF NOT EXISTS "verification" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "identifier" TEXT NOT NULL,
        "value" TEXT NOT NULL,
        "expiresAt" DATE NOT NULL,
        "createdAt" DATE NOT NULL,
        "updatedAt" DATE NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "verification_identifier_idx"
        ON "verification"("identifier");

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
        user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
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

      CREATE INDEX IF NOT EXISTS user_anime_anime_ratings
        ON user_anime(anime_id) WHERE score IS NOT NULL;
    `);
  })();
} finally {
  db.close();
}
