"use client";

import { useActionState } from "react";
import { updateStatusStateAction } from "@/app/actions/library";
import { statuses, type WatchStatus } from "@/lib/anime";

const labels: Record<WatchStatus, string> = { PLANNING: "วางแผนดู", WATCHING: "กำลังดู", COMPLETED: "ดูจบแล้ว", ON_HOLD: "พักไว้", DROPPED: "เลิกดู" };

export function StatusForm({ userAnimeId, status, suggestCompleted }: { userAnimeId: string; status: WatchStatus; suggestCompleted: boolean }) {
  const [state, action, pending] = useActionState(updateStatusStateAction, { error: "" });
  return <form action={action} className="detail-form">
    <input type="hidden" name="userAnimeId" value={userAnimeId} />
    <label htmlFor="status">สถานะ</label>
    <select id="status" name="status" defaultValue={status}>{statuses.map((value) => <option key={value} value={value}>{labels[value]}</option>)}</select>
    {suggestCompleted && <p className="form-hint">ดูครบทุกตอนแล้ว — ลองเปลี่ยนเป็น “ดูจบแล้ว” ได้ โดยระบบจะไม่เปลี่ยนให้อัตโนมัติ</p>}
    <button type="submit" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึกสถานะ"}</button>
    <p className={state.error ? "form-feedback error" : "form-feedback"} aria-live="polite" role={state.error ? "alert" : "status"}>{state.error || state.message}</p>
  </form>;
}
