import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";

import type { AnimeSnapshot } from "./anilist";
import { statuses, type WatchStatus, validateProgress, validateScore } from "./anime";

export type LibraryRow = AnimeSnapshot & {
  id: string;
  animeId: string;
  status: WatchStatus;
  currentEpisode: number;
  score: number | null;
  privateNote: string | null;
  createdAt: number;
  updatedAt: number;
};

export type LibraryFilters = {
  status?: WatchStatus;
  season?: string;
  year?: number;
};

type MutationResult = { animeId: string };
export type OwnedProgress = { currentEpisode: number; status: WatchStatus };

export function listOwnedProgressByAniListIds(
  database: Database.Database,
  userId: string,
  anilistIds: readonly number[],
): Map<number, OwnedProgress> {
  const ids = [...new Set(anilistIds.filter((id) => Number.isSafeInteger(id) && id > 0))];
  if (ids.length > 24) throw new Error("Expected at most 24 AniList IDs");
  if (ids.length === 0) return new Map();
  const placeholders = ids.map(() => "?").join(",");
  const rows = database.prepare(`SELECT a.anilist_id AS anilistId,
    ua.current_episode AS currentEpisode, ua.status
    FROM user_anime ua JOIN anime a ON a.id = ua.anime_id
    WHERE ua.user_id = ? AND a.anilist_id IN (${placeholders})`)
    .all(userId, ...ids) as Array<{ anilistId: number } & OwnedProgress>;
  return new Map(rows.map(({ anilistId, currentEpisode, status }) => [
    anilistId,
    { currentEpisode, status },
  ]));
}

const selectLibrary = `SELECT
  ua.id, ua.anime_id AS animeId, ua.status, ua.current_episode AS currentEpisode,
  ua.score, ua.private_note AS privateNote, ua.created_at AS createdAt,
  ua.updated_at AS updatedAt, a.anilist_id AS anilistId,
  a.title_romaji AS titleRomaji, a.title_english AS titleEnglish,
  a.title_native AS titleNative, a.cover_image_url AS coverImageUrl,
  a.total_episodes AS totalEpisodes, a.season, a.season_year AS seasonYear,
  a.format, a.airing_status AS airingStatus
FROM user_anime ua JOIN anime a ON a.id = ua.anime_id`;

function isStatus(value: string): value is WatchStatus {
  return (statuses as readonly string[]).includes(value);
}

export function addAnime(
  database: Database.Database,
  userId: string,
  snapshot: AnimeSnapshot,
): LibraryRow {
  return database.transaction(() => {
    const animeId = randomUUID();
    const now = Date.now();
    database.prepare(`INSERT INTO anime
      (id, anilist_id, title_romaji, title_english, title_native, cover_image_url,
       total_episodes, season, season_year, format, airing_status, synced_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(anilist_id) DO UPDATE SET
       title_romaji=excluded.title_romaji, title_english=excluded.title_english,
       title_native=excluded.title_native, cover_image_url=excluded.cover_image_url,
       total_episodes=excluded.total_episodes, season=excluded.season,
       season_year=excluded.season_year, format=excluded.format,
       airing_status=excluded.airing_status, synced_at=excluded.synced_at`).run(
      animeId,
      snapshot.anilistId,
      snapshot.titleRomaji,
      snapshot.titleEnglish,
      snapshot.titleNative,
      snapshot.coverImageUrl,
      snapshot.totalEpisodes,
      snapshot.season,
      snapshot.seasonYear,
      snapshot.format,
      snapshot.airingStatus,
      now,
    );
    const anime = database
      .prepare("SELECT id FROM anime WHERE anilist_id = ?")
      .get(snapshot.anilistId) as { id: string };
    database.prepare(`INSERT INTO user_anime
      (id,user_id,anime_id,status,current_episode,score,private_note,created_at,updated_at)
      VALUES (?, ?, ?, 'PLANNING', 0, NULL, NULL, ?, ?)
      ON CONFLICT(user_id, anime_id) DO NOTHING`).run(
      randomUUID(), userId, anime.id, now, now,
    );
    return database
      .prepare(`${selectLibrary} WHERE ua.user_id = ? AND ua.anime_id = ?`)
      .get(userId, anime.id) as LibraryRow;
  }).immediate();
}

export function listWatching(database: Database.Database, userId: string): LibraryRow[] {
  return database
    .prepare(`${selectLibrary} WHERE ua.user_id = ? AND ua.status = 'WATCHING' ORDER BY ua.updated_at DESC`)
    .all(userId) as LibraryRow[];
}

export function listLibrary(
  database: Database.Database,
  userId: string,
  filters: LibraryFilters = {},
): LibraryRow[] {
  const clauses = ["ua.user_id = ?"];
  const values: Array<string | number> = [userId];
  if (filters.status !== undefined) {
    if (!isStatus(filters.status)) throw new Error("Invalid status");
    clauses.push("ua.status = ?");
    values.push(filters.status);
  }
  if (filters.season !== undefined) {
    clauses.push("a.season = ?");
    values.push(filters.season);
  }
  if (filters.year !== undefined) {
    if (!Number.isSafeInteger(filters.year)) throw new Error("Invalid year");
    clauses.push("a.season_year = ?");
    values.push(filters.year);
  }
  return database
    .prepare(`${selectLibrary} WHERE ${clauses.join(" AND ")} ORDER BY ua.updated_at DESC`)
    .all(...values) as LibraryRow[];
}

export function getAnimeDetail(
  database: Database.Database,
  userId: string,
  animeId: string,
): LibraryRow | null {
  return (database
    .prepare(`${selectLibrary} WHERE ua.user_id = ? AND ua.anime_id = ?`)
    .get(userId, animeId) as LibraryRow | undefined) ?? null;
}

export function updateProgress(
  database: Database.Database,
  userId: string,
  userAnimeId: string,
  episode: number,
): MutationResult {
  return database.transaction(() => {
    const owned = database.prepare(`SELECT ua.anime_id AS animeId, a.total_episodes AS totalEpisodes
      FROM user_anime ua JOIN anime a ON a.id = ua.anime_id
      WHERE ua.id = ? AND ua.user_id = ?`).get(userAnimeId, userId) as
      | { animeId: string; totalEpisodes: number | null }
      | undefined;
    if (!owned) throw new Error("Not found");
    validateProgress(episode, owned.totalEpisodes);
    const result = database.prepare(`UPDATE user_anime SET current_episode = ?, updated_at = ?
      WHERE id = ? AND user_id = ? RETURNING anime_id AS animeId`)
      .get(episode, Date.now(), userAnimeId, userId) as MutationResult | undefined;
    if (!result) throw new Error("Not found");
    return result;
  }).immediate();
}

export function updateStatus(
  database: Database.Database,
  userId: string,
  userAnimeId: string,
  status: string,
): MutationResult {
  if (!isStatus(status)) throw new Error("Invalid status");
  const result = database.prepare(`UPDATE user_anime SET status = ?, updated_at = ?
    WHERE id = ? AND user_id = ? RETURNING anime_id AS animeId`)
    .get(status, Date.now(), userAnimeId, userId) as MutationResult | undefined;
  if (!result) throw new Error("Not found");
  return result;
}

export function updateScore(
  database: Database.Database,
  userId: string,
  userAnimeId: string,
  score: number | null,
): MutationResult {
  validateScore(score);
  const result = database.prepare(`UPDATE user_anime SET score = ?, updated_at = ?
    WHERE id = ? AND user_id = ? RETURNING anime_id AS animeId`)
    .get(score, Date.now(), userAnimeId, userId) as MutationResult | undefined;
  if (!result) throw new Error("Not found");
  return result;
}

export function updatePrivateNote(
  database: Database.Database,
  userId: string,
  userAnimeId: string,
  note: string | null,
): MutationResult {
  if (note !== null && note.length > 10_000) {
    throw new Error("Private note cannot exceed 10,000 characters");
  }
  const result = database.prepare(`UPDATE user_anime SET private_note = ?, updated_at = ?
    WHERE id = ? AND user_id = ? RETURNING anime_id AS animeId`)
    .get(note, Date.now(), userAnimeId, userId) as MutationResult | undefined;
  if (!result) throw new Error("Not found");
  return result;
}

export function getRatingAggregate(
  database: Database.Database,
  animeId: string,
): { average: number | null; count: number } {
  const row = database.prepare(`SELECT AVG(score) AS average, COUNT(score) AS count
    FROM user_anime WHERE anime_id = ? AND score IS NOT NULL`).get(animeId) as {
    average: number | null;
    count: number;
  };
  return { average: row.average, count: row.count };
}
