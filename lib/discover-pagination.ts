import type { AnimeSnapshot } from "./anilist";
import type { RawQuery } from "./catalog-filters";
import type { OwnedProgress } from "./library";

export function searchParamsToRawQuery(searchParams: URLSearchParams): RawQuery {
  const query: RawQuery = {};
  for (const [key, value] of searchParams) {
    const existing = query[key];
    query[key] = existing === undefined
      ? value
      : Array.isArray(existing)
        ? [...existing, value]
        : [existing, value];
  }
  return query;
}

export function mergeOwnerProgress(
  results: readonly AnimeSnapshot[],
  progressByAniListId: ReadonlyMap<number, OwnedProgress>,
): Array<AnimeSnapshot & { ownerProgress?: OwnedProgress }> {
  return results.map((anime) => {
    const ownerProgress = progressByAniListId.get(anime.anilistId);
    return ownerProgress ? { ...anime, ownerProgress: { ...ownerProgress } } : { ...anime };
  });
}
