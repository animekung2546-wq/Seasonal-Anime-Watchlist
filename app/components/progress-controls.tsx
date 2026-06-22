"use client";

import { useActionState } from "react";

import { updateProgressStateAction } from "@/app/actions/library";
import type { ActionResult } from "@/lib/library-action";

const initialState: ActionResult = { error: "" };

type ProgressControlsProps = {
  userAnimeId: string;
  currentEpisode: number;
  totalEpisodes: number | null;
  title: string;
};

export function ProgressControls({
  userAnimeId,
  currentEpisode,
  totalEpisodes,
  title,
}: ProgressControlsProps) {
  const [state, formAction, pending] = useActionState(
    updateProgressStateAction,
    initialState,
  );
  const totalLabel = totalEpisodes === null ? "?" : totalEpisodes;

  return (
    <div className="progress-control-group">
      <div className="progress-actions" aria-label={`ปรับตอนของ ${title}`}>
        <form action={formAction}>
          <input type="hidden" name="userAnimeId" value={userAnimeId} />
          <input type="hidden" name="episode" value={currentEpisode - 1} />
          <button
            type="submit"
            disabled={currentEpisode === 0 || pending}
            aria-label={`ลดตอนของ ${title} ลงหนึ่งตอน`}
          >
            −
          </button>
        </form>
        <span
          className="episode-count"
          aria-label={`ดูแล้ว ${currentEpisode} จาก ${totalLabel} ตอน`}
        >
          {currentEpisode}<small>/{totalLabel}</small>
        </span>
        <form action={formAction}>
          <input type="hidden" name="userAnimeId" value={userAnimeId} />
          <input type="hidden" name="episode" value={currentEpisode + 1} />
          <button
            type="submit"
            disabled={pending || (totalEpisodes !== null && currentEpisode >= totalEpisodes)}
            aria-label={`เพิ่มตอนของ ${title} หนึ่งตอน`}
          >
            +
          </button>
        </form>
      </div>
      <p
        className="progress-status"
        aria-live="polite"
        role={state.error ? "alert" : "status"}
      >
        {pending ? "กำลังบันทึก…" : state.error}
      </p>
    </div>
  );
}
