import { searchAnime, type AnimeSnapshot } from "./anilist";
import type { AnimeSeason } from "./catalog-filters";

type DiscoverInput = { search: string; season: AnimeSeason; year: number };
type Search = (variables: {
  search?: string;
  season?: string;
  seasonYear?: number;
}) => Promise<AnimeSnapshot[]>;

export async function loadDiscoverResults(
  input: DiscoverInput,
  search: Search = searchAnime,
): Promise<
  | { ok: true; results: AnimeSnapshot[] }
  | { ok: false; message: "AniList ไม่พร้อมใช้งานตอนนี้ แต่คลังที่บันทึกไว้ยังใช้งานได้" }
> {
  try {
    return {
      ok: true,
      results: await search({
        ...(input.search ? { search: input.search } : {}),
        season: input.season,
        seasonYear: input.year,
      }),
    };
  } catch {
    return {
      ok: false,
      message: "AniList ไม่พร้อมใช้งานตอนนี้ แต่คลังที่บันทึกไว้ยังใช้งานได้",
    };
  }
}
