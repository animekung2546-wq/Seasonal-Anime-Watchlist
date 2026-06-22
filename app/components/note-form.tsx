"use client";

import { useActionState } from "react";
import { updatePrivateNoteStateAction } from "@/app/actions/library";

export function NoteForm({ userAnimeId, note }: { userAnimeId: string; note: string | null }) {
  const [state, action, pending] = useActionState(updatePrivateNoteStateAction, { error: "" });
  return <form action={action} className="detail-form note-form">
    <input type="hidden" name="userAnimeId" value={userAnimeId} />
    <label htmlFor="note">โน้ตส่วนตัว</label>
    <textarea id="note" name="note" rows={8} maxLength={10_000} defaultValue={note ?? ""} aria-describedby="note-privacy" />
    <p id="note-privacy" className="form-hint">มองเห็นได้เฉพาะคุณ ไม่ถูกนำไปแสดงในคะแนนรวม</p>
    <button type="submit" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึกโน้ต"}</button>
    <p className={state.error ? "form-feedback error" : "form-feedback"} aria-live="polite" role={state.error ? "alert" : "status"}>{state.error || state.message}</p>
  </form>;
}
