export const statuses = [
  "PLANNING",
  "WATCHING",
  "COMPLETED",
  "ON_HOLD",
  "DROPPED",
] as const;

export type WatchStatus = (typeof statuses)[number];

const progressError =
  "Episode progress must be a non-negative integer within the total";
const scoreError = "Score must be null or an integer from 1 to 10";

export function validateProgress(value: number, total: number | null): void {
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    (total !== null &&
      (!Number.isSafeInteger(total) || total < 0 || value > total))
  ) {
    throw new Error(progressError);
  }
}

export function validateScore(value: number | null): void {
  if (
    value !== null &&
    (!Number.isInteger(value) || value < 1 || value > 10)
  ) {
    throw new Error(scoreError);
  }
}

export function ratingSummary(scores: readonly (number | null)[]): {
  average: number | null;
  count: number;
} {
  scores.forEach(validateScore);
  const rated = scores.filter((score): score is number => score !== null);
  const count = rated.length;

  return {
    average: count === 0 ? null : rated.reduce((sum, score) => sum + score, 0) / count,
    count,
  };
}
