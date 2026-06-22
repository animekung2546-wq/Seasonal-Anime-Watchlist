"use server";

import { revalidatePath } from "next/cache";

import { getAnimeById } from "@/lib/anilist";
import { db } from "@/lib/db";
import {
  addAnime,
  updatePrivateNote,
  updateProgress,
  updateScore,
  updateStatus,
} from "@/lib/library";
import { requireUser } from "@/lib/session";

type ActionResult = { error: string };

function textField(formData: FormData, name: string): string {
  const value = formData.get(name);
  if (typeof value !== "string") throw new Error("Invalid input");
  return value;
}

function integerField(formData: FormData, name: string): number {
  const raw = textField(formData, name);
  if (!/^-?\d+$/.test(raw)) throw new Error("Invalid input");
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) throw new Error("Invalid input");
  return value;
}

function safeError(error: unknown): ActionResult {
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

function revalidateLibrary(animeId: string): void {
  revalidatePath("/");
  revalidatePath("/library");
  revalidatePath(`/anime/${animeId}`);
}

export async function addAnimeAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const anilistId = integerField(formData, "anilistId");
    if (anilistId <= 0) throw new Error("Invalid input");
    const snapshot = await getAnimeById(anilistId);
    const item = addAnime(db, user.id, snapshot);
    revalidateLibrary(item.animeId);
    return { error: "" };
  } catch (error) {
    return safeError(error);
  }
}

export async function updateProgressAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const item = updateProgress(
      db,
      user.id,
      textField(formData, "userAnimeId"),
      integerField(formData, "episode"),
    );
    revalidateLibrary(item.animeId);
    return { error: "" };
  } catch (error) {
    return safeError(error);
  }
}

export async function updateStatusAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const item = updateStatus(
      db,
      user.id,
      textField(formData, "userAnimeId"),
      textField(formData, "status"),
    );
    revalidateLibrary(item.animeId);
    return { error: "" };
  } catch (error) {
    return safeError(error);
  }
}

export async function updateScoreAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const rawScore = textField(formData, "score");
    const item = updateScore(
      db,
      user.id,
      textField(formData, "userAnimeId"),
      rawScore === "" ? null : integerField(formData, "score"),
    );
    revalidateLibrary(item.animeId);
    return { error: "" };
  } catch (error) {
    return safeError(error);
  }
}

export async function updatePrivateNoteAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const rawNote = textField(formData, "note");
    const item = updatePrivateNote(
      db,
      user.id,
      textField(formData, "userAnimeId"),
      rawNote === "" ? null : rawNote,
    );
    revalidateLibrary(item.animeId);
    return { error: "" };
  } catch (error) {
    return safeError(error);
  }
}
