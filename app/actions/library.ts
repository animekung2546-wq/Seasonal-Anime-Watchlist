"use server";

import { revalidatePath } from "next/cache";

import { getAnimeById } from "@/lib/anilist";
import { getDb } from "@/lib/db";
import {
  integerField,
  ownedMutationInput,
  publicActionError,
  textField,
  type ActionResult,
} from "@/lib/library-action";
import {
  addAnime,
  updatePrivateNote,
  updateProgress,
  updateScore,
  updateStatus,
} from "@/lib/library";
import { requireUser } from "@/lib/session";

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
    const item = addAnime(getDb(), user.id, snapshot);
    revalidateLibrary(item.animeId);
    return { error: "", message: "บันทึกแล้ว" };
  } catch (error) {
    return publicActionError(error);
  }
}

export async function updateProgressAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const { userId, userAnimeId } = ownedMutationInput(user.id, formData);
    const item = updateProgress(
      getDb(),
      userId,
      userAnimeId,
      integerField(formData, "episode"),
    );
    revalidateLibrary(item.animeId);
    return { error: "", message: "บันทึกตอนแล้ว" };
  } catch (error) {
    return publicActionError(error);
  }
}

export async function updateProgressStateAction(
  _previousState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return updateProgressAction(formData);
}

export async function updateStatusAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const { userId, userAnimeId } = ownedMutationInput(user.id, formData);
    const item = updateStatus(
      getDb(),
      userId,
      userAnimeId,
      textField(formData, "status"),
    );
    revalidateLibrary(item.animeId);
    return { error: "", message: "บันทึกสถานะแล้ว" };
  } catch (error) {
    return publicActionError(error);
  }
}

export async function updateScoreAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const rawScore = textField(formData, "score");
    const { userId, userAnimeId } = ownedMutationInput(user.id, formData);
    const item = updateScore(
      getDb(),
      userId,
      userAnimeId,
      rawScore === "" ? null : integerField(formData, "score"),
    );
    revalidateLibrary(item.animeId);
    return { error: "", message: "บันทึกคะแนนแล้ว" };
  } catch (error) {
    return publicActionError(error);
  }
}

export async function updatePrivateNoteAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const rawNote = textField(formData, "note");
    const { userId, userAnimeId } = ownedMutationInput(user.id, formData);
    const item = updatePrivateNote(
      getDb(),
      userId,
      userAnimeId,
      rawNote === "" ? null : rawNote,
    );
    revalidateLibrary(item.animeId);
    return { error: "", message: "บันทึกโน้ตส่วนตัวแล้ว" };
  } catch (error) {
    return publicActionError(error);
  }
}

export async function updateStatusStateAction(_state: ActionResult, formData: FormData) {
  return updateStatusAction(formData);
}

export async function updateScoreStateAction(_state: ActionResult, formData: FormData) {
  return updateScoreAction(formData);
}

export async function updatePrivateNoteStateAction(_state: ActionResult, formData: FormData) {
  return updatePrivateNoteAction(formData);
}
