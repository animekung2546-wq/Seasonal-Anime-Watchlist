import type { WatchStatus } from "./anime";

export function formatRatingAggregate(summary: { average: number | null; count: number }): string {
  if (summary.count === 0 || summary.average === null) return "ยังไม่มีคะแนนจากผู้ชม";
  return `${summary.average.toFixed(1)} / 10 จาก ${summary.count} คน`;
}

export function shouldSuggestCompleted(
  currentEpisode: number,
  totalEpisodes: number | null,
  status: WatchStatus,
): boolean {
  return totalEpisodes !== null && currentEpisode === totalEpisodes && status !== "COMPLETED";
}
