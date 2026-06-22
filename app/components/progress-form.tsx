"use client";

import { useActionState } from "react";
import { updateProgressStateAction } from "@/app/actions/library";

export function ProgressForm({ userAnimeId, currentEpisode, totalEpisodes }: { userAnimeId: string; currentEpisode: number; totalEpisodes: number | null }) {
  const [state, action, pending] = useActionState(updateProgressStateAction, { error: "" });
  return <form action={action} className="detail-form">
    <input type="hidden" name="userAnimeId" value={userAnimeId} />
    <label htmlFor="episode">ตอนที่ดูถึง</label>
    <input id="episode" name="episode" type="number" inputMode="numeric" min={0} max={totalEpisodes ?? undefined} step={1} defaultValue={currentEpisode} required />
    <button type="submit" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึกตอน"}</button>
    <p className={state.error ? "form-feedback error" : "form-feedback"} aria-live="polite" role={state.error ? "alert" : "status"}>{state.error || state.message}</p>
  </form>;
}
