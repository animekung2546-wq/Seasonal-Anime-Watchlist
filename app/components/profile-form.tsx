"use client";

import { useActionState } from "react";
import { updateProfileAction } from "@/app/actions/profile";

export function ProfileForm({ email, displayName, imageUrl }: { email: string; displayName: string; imageUrl: string }) {
  const [state, action, pending] = useActionState(updateProfileAction, { error: "" });
  return <form action={action} className="profile-form">
    <div className="field"><label htmlFor="email">อีเมล</label><input id="email" value={email} readOnly /></div>
    <div className="field"><label htmlFor="displayName">ชื่อที่แสดง</label><input id="displayName" name="displayName" defaultValue={displayName} minLength={1} maxLength={80} required /></div>
    <div className="field"><label htmlFor="imageUrl">URL รูปโปรไฟล์</label><input id="imageUrl" name="imageUrl" type="url" inputMode="url" defaultValue={imageUrl} placeholder="https://…" /></div>
    <button type="submit" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึกโปรไฟล์"}</button>
    <p className={state.error ? "form-feedback error" : "form-feedback"} aria-live="polite" role={state.error ? "alert" : "status"}>{state.error || state.message}</p>
  </form>;
}
