const thaiSeasons = [
  "ฤดูหนาว",
  "ฤดูใบไม้ผลิ",
  "ฤดูร้อน",
  "ฤดูใบไม้ร่วง",
] as const;

export function currentSeason(date: Date): { season: string; year: number } {
  return {
    season: thaiSeasons[Math.floor(date.getMonth() / 3)],
    year: date.getFullYear(),
  };
}

export function progressPercent(current: number, total: number | null): number {
  if (total && total > 0) return Math.min(100, (current / total) * 100);
  if (current === 0) return 0;
  return Math.min(72, 8 + current * 4);
}
