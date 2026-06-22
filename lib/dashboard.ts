const thaiSeasons = [
  "ฤดูหนาว",
  "ฤดูใบไม้ผลิ",
  "ฤดูร้อน",
  "ฤดูใบไม้ร่วง",
] as const;

export function currentSeason(date: Date): { season: string; year: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    month: "numeric",
    year: "numeric",
  }).formatToParts(date);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const year = Number(parts.find((part) => part.type === "year")?.value);

  return {
    season: thaiSeasons[Math.floor((month - 1) / 3)],
    year,
  };
}

export function currentAniListSeason(date: Date): "WINTER" | "SPRING" | "SUMMER" | "FALL" {
  const month = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    month: "numeric",
  }).format(date));
  return (["WINTER", "SPRING", "SUMMER", "FALL"] as const)[
    Math.floor((month - 1) / 3)
  ];
}

export function progressPercent(current: number, total: number | null): number {
  if (total && total > 0) return Math.min(100, (current / total) * 100);
  if (current === 0) return 0;
  return Math.min(72, 8 + current * 4);
}

export function allowedCoverUrl(value: string | null): string | null {
  if (value === null) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === "s4.anilist.co" &&
      url.port === "" &&
      (url.pathname.startsWith("/file/anilistcdn/media/anime/cover/") ||
        url.pathname.startsWith("/images/"))
      ? url.href
      : null;
  } catch {
    return null;
  }
}
