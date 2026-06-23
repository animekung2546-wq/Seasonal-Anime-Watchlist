import type { AnimeSnapshot } from "./anilist";
import { statuses } from "./anime";
import type { OwnedProgress } from "./library";

export type EnrichedAnime = AnimeSnapshot & { ownerProgress?: OwnedProgress };
export type PaginationState = {
  items: EnrichedAnime[]; nextPage: number; hasNextPage: boolean; loading: boolean; error: boolean;
};

const nullableString = (value: unknown): value is string | null => value === null || typeof value === "string";
const nullableInteger = (value: unknown): value is number | null => value === null || Number.isSafeInteger(value);

function validAnime(value: unknown): value is EnrichedAnime {
  if (!value || typeof value !== "object") return false;
  const anime = value as Record<string, unknown>;
  const owner = anime.ownerProgress;
  const validOwner = owner === undefined || (!!owner && typeof owner === "object" &&
    Number.isSafeInteger((owner as Record<string, unknown>).currentEpisode) &&
    ((owner as Record<string, unknown>).currentEpisode as number) >= 0 &&
    (statuses as readonly unknown[]).includes((owner as Record<string, unknown>).status));
  return Number.isSafeInteger(anime.anilistId) && (anime.anilistId as number) > 0 &&
    typeof anime.titleRomaji === "string" && anime.titleRomaji.trim().length > 0 &&
    nullableString(anime.titleEnglish) && nullableString(anime.titleNative) && nullableString(anime.coverImageUrl) &&
    nullableInteger(anime.totalEpisodes) && (anime.totalEpisodes === null || (anime.totalEpisodes as number) >= 0) &&
    nullableString(anime.season) && nullableInteger(anime.seasonYear) && nullableString(anime.format) &&
    nullableString(anime.airingStatus) && nullableInteger(anime.nextAiringEpisode) &&
    (anime.nextAiringEpisode === null || (anime.nextAiringEpisode as number) > 0) && validOwner;
}

export function validDiscoverPayload(value: unknown): value is { results: EnrichedAnime[]; hasNextPage: boolean } {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  return typeof body.hasNextPage === "boolean" && Array.isArray(body.results) && body.results.every(validAnime);
}

export function initialPagination(items: EnrichedAnime[], hasNextPage: boolean): PaginationState {
  return { items, nextPage: 2, hasNextPage, loading: false, error: false };
}

export function paginationFailure(state: PaginationState): PaginationState {
  return { ...state, loading: false, error: true };
}

export function paginationSuccess(state: PaginationState, received: EnrichedAnime[], hasNextPage: boolean): PaginationState {
  return {
    items: [...new Map([...state.items, ...received].map((item) => [item.anilistId, item])).values()],
    nextPage: state.nextPage + 1, hasNextPage, loading: false, error: false,
  };
}
