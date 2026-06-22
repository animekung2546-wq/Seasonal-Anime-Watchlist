export type ActionResult = { error: string; message?: string };

export function textField(formData: FormData, name: string): string {
  const value = formData.get(name);
  if (typeof value !== "string") throw new Error("Invalid input");
  return value;
}

export function integerField(formData: FormData, name: string): number {
  const raw = textField(formData, name);
  if (!/^-?\d+$/.test(raw)) throw new Error("Invalid input");
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) throw new Error("Invalid input");
  return value;
}

export function ownedMutationInput(
  sessionUserId: string,
  formData: FormData,
): { userId: string; userAnimeId: string } {
  return {
    userId: sessionUserId,
    userAnimeId: textField(formData, "userAnimeId"),
  };
}

export function publicActionError(error: unknown): ActionResult {
  const message = error instanceof Error ? error.message : "";
  const allowed = [
    "AniList unavailable",
    "Invalid input",
    "Invalid status",
    "Not found",
    "Episode progress must be a non-negative integer within the total",
    "Score must be null or an integer from 1 to 10",
    "Private note cannot exceed 10,000 characters",
  ];
  return { error: allowed.includes(message) ? message : "Unable to update library" };
}
