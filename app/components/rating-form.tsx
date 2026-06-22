"use client";

import { useActionState } from "react";
import { updateScoreStateAction } from "@/app/actions/library";

export function RatingForm({ userAnimeId, score }: { userAnimeId: string; score: number | null }) {
  const [state, action, pending] = useActionState(updateScoreStateAction, { error: "" });
  return <form action={action} className="detail-form">
    <input type="hidden" name="userAnimeId" value={userAnimeId} />
    <label htmlFor="score">คะแนนส่วนตัว</label>
    <select id="score" name="score" defaultValue={score ?? ""}><option value="">ยังไม่ให้คะแนน</option>{Array.from({ length: 10 }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value} / 10</option>)}</select>
    <button type="submit" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึกคะแนน"}</button>
    <p className={state.error ? "form-feedback error" : "form-feedback"} aria-live="polite" role={state.error ? "alert" : "status"}>{state.error || state.message}</p>
  </form>;
}
