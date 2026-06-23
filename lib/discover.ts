import { searchAnime, type AnimeSnapshot } from "./anilist";
import type { AnimeAiringStatus, AnimeFormat, AnimeSeason } from "./catalog-filters";

type DiscoverInput = {
  search: string;
  page?: number;
  season?: AnimeSeason;
  year?: number;
  format?: AnimeFormat;
  airingStatus?: AnimeAiringStatus;
};
type Search = (variables: {
  search?: string;
  season?: string;
  seasonYear?: number;
  format?: string;
  status?: string;
}) => Promise<AnimeSnapshot[]>;

const cache = new Map<string, { expiresAt: number; results: AnimeSnapshot[] }>();
const inflight = new Map<string, Promise<AnimeSnapshot[]>>();
const ttlMs = 60_000;
const maxEntries = 100;

// ponytail: per-process cache suits one server; add a shared cache/rate limiter only when multi-instance load demands it.
function cacheKey(input: DiscoverInput): string {
  return `${input.search.trim().toLocaleLowerCase("en-US")}\0${input.page ?? 1}\0${input.season ?? ""}\0${input.year ?? ""}\0${input.format ?? ""}\0${input.airingStatus ?? ""}`;
}

function copy(results: readonly AnimeSnapshot[]): AnimeSnapshot[] {
  return results.map((anime) => ({ ...anime }));
}

export async function loadDiscoverResults(
  input: DiscoverInput,
  search: Search = searchAnime,
  now: () => number = Date.now,
): Promise<
  | { ok: true; results: AnimeSnapshot[] }
  | { ok: false; message: "AniList ไม่พร้อมใช้งานตอนนี้ แต่คลังที่บันทึกไว้ยังใช้งานได้" }
> {
  try {
    const key = cacheKey(input);
    const cached = cache.get(key);
    if (cached && cached.expiresAt > now()) return { ok: true, results: copy(cached.results) };
    if (cached) cache.delete(key);

    let request = inflight.get(key);
    if (!request) {
      request = search({
        ...(input.search ? { search: input.search.trim() } : {}),
        ...(input.season ? { season: input.season } : {}),
        ...(input.year ? { seasonYear: input.year } : {}),
        ...(input.format ? { format: input.format } : {}),
        ...(input.airingStatus ? { status: input.airingStatus } : {}),
      }).then((results) => {
        const stored = copy(results);
        cache.set(key, { expiresAt: now() + ttlMs, results: stored });
        while (cache.size > maxEntries) cache.delete(cache.keys().next().value!);
        return stored;
      }).finally(() => inflight.delete(key));
      inflight.set(key, request);
    }
    return {
      ok: true,
      results: copy(await request),
    };
  } catch {
    return {
      ok: false,
      message: "AniList ไม่พร้อมใช้งานตอนนี้ แต่คลังที่บันทึกไว้ยังใช้งานได้",
    };
  }
}
