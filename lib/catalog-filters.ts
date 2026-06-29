import type { ActionResult } from "./library-action";
import { statuses, type WatchStatus } from "./anime";
import { currentSeason } from "./dashboard";
import type { LibraryFilters } from "./library";

export const seasons = ["WINTER", "SPRING", "SUMMER", "FALL"] as const;
export type AnimeSeason = (typeof seasons)[number];
export const mediaFormats = ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC"] as const;
export type AnimeFormat = (typeof mediaFormats)[number];
export const airingStatuses = ["FINISHED", "RELEASING", "NOT_YET_RELEASED", "CANCELLED", "HIATUS"] as const;
export type AnimeAiringStatus = (typeof airingStatuses)[number];
export const automaticAiringStatus = "DEFAULT" as const;
export type RawQuery = Record<string, string | string[] | undefined>;

export const invalidFilterMessage = "ตัวกรองไม่ถูกต้อง กรุณาตรวจสอบฤดูกาลและปี";

type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: typeof invalidFilterMessage };

function single(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) throw new Error(invalidFilterMessage);
  return value;
}

function yearValue(raw: string | undefined, currentYear: number): number | undefined {
  if (raw === undefined || raw === "") return undefined;
  if (!/^\d{4}$/.test(raw)) throw new Error(invalidFilterMessage);
  const year = Number(raw);
  if (year < 1960 || year > currentYear + 2) throw new Error(invalidFilterMessage);
  return year;
}

function seasonValue(raw: string | undefined): AnimeSeason | undefined {
  if (raw === undefined || raw === "") return undefined;
  if (!(seasons as readonly string[]).includes(raw)) throw new Error(invalidFilterMessage);
  return raw as AnimeSeason;
}

function pageValue(raw: string | undefined): number {
  if (raw === undefined || raw === "") return 1;
  if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    throw new Error(invalidFilterMessage);
  }
  return Number(raw);
}

function enumValue<const T extends readonly string[]>(
  raw: string | undefined,
  allowed: T,
): T[number] | undefined {
  if (raw === undefined || raw === "") return undefined;
  if (!allowed.includes(raw)) throw new Error(invalidFilterMessage);
  return raw as T[number];
}

export function parseDiscoverQuery(
  query: RawQuery,
  now = new Date(),
): ParseResult<{
  search: string;
  page: number;
  season?: AnimeSeason;
  year?: number;
  format?: AnimeFormat;
  airingStatus?: AnimeAiringStatus;
}> {
  try {
    const currentYear = currentSeason(now).year;
    const search = (single(query.search) ?? "").trim();
    if (search.length > 100) throw new Error(invalidFilterMessage);
    const page = pageValue(single(query.page));
    const season = seasonValue(single(query.season));
    const year = yearValue(single(query.year), currentYear);
    if (year !== undefined && season === undefined) throw new Error(invalidFilterMessage);
    const format = enumValue(single(query.format), mediaFormats);
    const rawAiringStatus = single(query.airingStatus);
    const automaticStatus = rawAiringStatus === automaticAiringStatus;
    const airingStatus = automaticStatus ? undefined : enumValue(rawAiringStatus, airingStatuses);
    return {
      ok: true,
      value: {
        search,
        page,
        ...(search ? {} : season ? { season } : {}),
        ...(search ? {} : year ? { year } : {}),
        ...(format ? { format } : {}),
        ...(airingStatus
          ? { airingStatus }
          : search || (rawAiringStatus !== undefined && !automaticStatus)
            ? {}
            : { airingStatus: "RELEASING" as const }),
      },
    };
  } catch {
    return { ok: false, message: invalidFilterMessage };
  }
}

export function discoverAiringStatusMode(raw: string | string[] | undefined): "automatic" | "manual" {
  if (Array.isArray(raw)) return "manual";
  return raw === undefined || raw === automaticAiringStatus ? "automatic" : "manual";
}

export function parseLibraryQuery(
  query: RawQuery,
  now = new Date(),
): ParseResult<LibraryFilters> {
  try {
    const currentYear = currentSeason(now).year;
    const rawStatus = single(query.status);
    if (rawStatus !== undefined && rawStatus !== "" &&
      !(statuses as readonly string[]).includes(rawStatus)) {
      throw new Error(invalidFilterMessage);
    }
    const status = rawStatus === undefined || rawStatus === ""
      ? undefined
      : rawStatus as WatchStatus;
    const season = seasonValue(single(query.season));
    const year = yearValue(single(query.year), currentYear);
    return {
      ok: true,
      value: {
        ...(status ? { status } : {}),
        ...(season ? { season } : {}),
        ...(year ? { year } : {}),
      },
    };
  } catch {
    return { ok: false, message: invalidFilterMessage };
  }
}

export type AddAnimeFeedback = {
  kind: "idle" | "success" | "error";
  message: string;
};

export function addAnimeFeedback(result: ActionResult): AddAnimeFeedback {
  if (!result.error) return { kind: "success", message: "เพิ่มเข้าคลังแล้ว" };
  return {
    kind: "error",
    message: result.error === "AniList unavailable"
      ? "AniList ไม่พร้อมใช้งาน กรุณาลองใหม่ภายหลัง"
      : "เพิ่มเข้าคลังไม่ได้ กรุณาลองใหม่",
  };
}
