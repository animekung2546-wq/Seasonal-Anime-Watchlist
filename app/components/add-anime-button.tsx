"use client";

import { useActionState } from "react";

import { addAnimeAction } from "@/app/actions/library";
import { addAnimeFeedback, type AddAnimeFeedback } from "@/lib/catalog-filters";

const initialState: AddAnimeFeedback = { kind: "idle", message: "" };

export function AddAnimeButton({ anilistId, title }: { anilistId: number; title: string }) {
  const [state, action, pending] = useActionState(
    async (_previous: AddAnimeFeedback, formData: FormData) =>
      addAnimeFeedback(await addAnimeAction(formData)),
    initialState,
  );

  return (
    <form className="add-anime-form" action={action}>
      <input type="hidden" name="anilistId" value={anilistId} />
      <button type="submit" disabled={pending || state.kind === "success"} aria-label={`เพิ่ม ${title} เข้าคลัง`}>
        {pending ? "กำลังเพิ่ม…" : state.kind === "success" ? "เพิ่มแล้ว ✓" : "+ เพิ่มเข้าคลัง"}
      </button>
      <p className={`add-feedback ${state.kind}`} aria-live="polite" role={state.kind === "error" ? "alert" : "status"}>
        {state.message}
      </p>
    </form>
  );
}
