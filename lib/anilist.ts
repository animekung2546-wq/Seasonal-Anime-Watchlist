export type AnimeSnapshot = {
  anilistId: number;
  titleRomaji: string;
  titleEnglish: string | null;
  titleNative: string | null;
  coverImageUrl: string | null;
  totalEpisodes: number | null;
  season: string | null;
  seasonYear: number | null;
  format: string | null;
  airingStatus: string | null;
  nextAiringEpisode: number | null;
};

export type SearchVariables = {
  page: number;
  perPage: number;
  search?: string;
  season?: string;
  seasonYear?: number;
  format?: string;
  status?: string;
};

type AniListMedia = {
  id: number;
  title: {
    romaji: string;
    english: string | null;
    native: string | null;
  };
  coverImage: { large: string | null } | null;
  episodes: number | null;
  season: string | null;
  seasonYear: number | null;
  format: string | null;
  status: string | null;
  nextAiringEpisode?: { episode: number } | null;
};

type AniListResponse = {
  data: {
    Page: {
      media: AniListMedia[];
      pageInfo: { hasNextPage: boolean };
    };
  };
};

const endpoint = "https://graphql.anilist.co";
const unavailable = "AniList unavailable";
export type AnimeSearchPage = { results: AnimeSnapshot[]; hasNextPage: boolean };

const query = `query($page: Int!, $perPage: Int!, $search: String, $season: MediaSeason, $seasonYear: Int, $format: MediaFormat, $status: MediaStatus) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { hasNextPage }
    media(type: ANIME, search: $search, season: $season, seasonYear: $seasonYear, format: $format, status: $status) {
      id
      title { romaji english native }
      coverImage { large }
      episodes
      season
      seasonYear
      format
      status
      nextAiringEpisode { episode }
    }
  }
}`;
const detailQuery = `query($id: Int!) {
  Media(id: $id, type: ANIME) {
    id
    title { romaji english native }
    coverImage { large }
    episodes
    season
    seasonYear
    format
    status
    nextAiringEpisode { episode }
  }
}`;

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isNullableInteger(value: unknown): value is number | null {
  return value === null || Number.isSafeInteger(value);
}

function isMedia(value: unknown, requireAiringProgress = false): value is AniListMedia {
  if (typeof value !== "object" || value === null) return false;

  const media = value as Record<string, unknown>;
  const title = media.title;
  const coverImage = media.coverImage;
  const nextAiringEpisode = media.nextAiringEpisode;

  return (
    Number.isSafeInteger(media.id) &&
    (media.id as number) > 0 &&
    typeof title === "object" &&
    title !== null &&
    typeof (title as Record<string, unknown>).romaji === "string" &&
    ((title as Record<string, unknown>).romaji as string).trim().length > 0 &&
    isNullableString((title as Record<string, unknown>).english) &&
    isNullableString((title as Record<string, unknown>).native) &&
    (coverImage === null ||
      (typeof coverImage === "object" &&
        isNullableString((coverImage as Record<string, unknown>).large))) &&
    isNullableInteger(media.episodes) &&
    (media.episodes === null || (media.episodes as number) >= 0) &&
    isNullableString(media.season) &&
    isNullableInteger(media.seasonYear) &&
    isNullableString(media.format) &&
    isNullableString(media.status) &&
    ((!requireAiringProgress && nextAiringEpisode === undefined) || nextAiringEpisode === null ||
      (typeof nextAiringEpisode === "object" &&
        Number.isSafeInteger((nextAiringEpisode as Record<string, unknown>).episode) &&
        ((nextAiringEpisode as Record<string, unknown>).episode as number) > 0))
  );
}

function parseResponse(value: unknown): AniListResponse | null {
  if (typeof value !== "object" || value === null || "errors" in value) {
    return null;
  }

  const data = (value as Record<string, unknown>).data;
  if (typeof data !== "object" || data === null) return null;
  const page = (data as Record<string, unknown>).Page;
  if (typeof page !== "object" || page === null) return null;
  const media = (page as Record<string, unknown>).media;
  const pageInfo = (page as Record<string, unknown>).pageInfo;

  return typeof pageInfo === "object" && pageInfo !== null &&
    typeof (pageInfo as Record<string, unknown>).hasNextPage === "boolean" &&
    Array.isArray(media) && media.every((item) => isMedia(item, true))
    ? (value as AniListResponse)
    : null;
}

function toSnapshot(item: AniListMedia): AnimeSnapshot {
  return {
    anilistId: item.id,
    titleRomaji: item.title.romaji,
    titleEnglish: item.title.english,
    titleNative: item.title.native,
    coverImageUrl: item.coverImage?.large ?? null,
    totalEpisodes: item.episodes,
    season: item.season,
    seasonYear: item.seasonYear,
    format: item.format,
    airingStatus: item.status,
    nextAiringEpisode: item.nextAiringEpisode?.episode ?? null,
  };
}

export async function searchAnimePage(
  variables: SearchVariables,
  fetcher: typeof fetch = fetch,
): Promise<AnimeSearchPage> {
  try {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) throw new Error(unavailable);

    const body = parseResponse(await response.json());
    if (body === null) throw new Error(unavailable);

    return {
      results: body.data.Page.media.map(toSnapshot),
      hasNextPage: body.data.Page.pageInfo.hasNextPage,
    };
  } catch {
    throw new Error(unavailable);
  }
}

export async function searchAnime(
  variables: Omit<SearchVariables, "page" | "perPage">,
  fetcher: typeof fetch = fetch,
): Promise<AnimeSnapshot[]> {
  return (await searchAnimePage({ page: 1, perPage: 24, ...variables }, fetcher)).results;
}

export async function getAnimeById(
  anilistId: number,
  fetcher: typeof fetch = fetch,
): Promise<AnimeSnapshot> {
  try {
    if (!Number.isSafeInteger(anilistId) || anilistId <= 0) throw new Error(unavailable);
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ query: detailQuery, variables: { id: anilistId } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(unavailable);
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || "errors" in body) throw new Error(unavailable);
    const data = (body as Record<string, unknown>).data;
    if (typeof data !== "object" || data === null) throw new Error(unavailable);
    const media = (data as Record<string, unknown>).Media;
    if (!isMedia(media) || media.id !== anilistId) throw new Error(unavailable);
    return toSnapshot(media);
  } catch {
    throw new Error(unavailable);
  }
}
