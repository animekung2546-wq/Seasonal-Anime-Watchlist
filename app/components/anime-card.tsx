import Link from "next/link";

import { updateProgressFormAction } from "@/app/actions/library";
import { progressPercent } from "@/lib/dashboard";
import type { LibraryRow } from "@/lib/library";

type AnimeCardProps = { anime: LibraryRow; index: number };

export function AnimeCard({ anime, index }: AnimeCardProps) {
  const title = anime.titleEnglish || anime.titleRomaji || anime.titleNative || "ไม่มีชื่อ";
  const progress = progressPercent(anime.currentEpisode, anime.totalEpisodes);
  const totalLabel = anime.totalEpisodes === null ? "?" : anime.totalEpisodes;
  const season = [anime.season, anime.seasonYear].filter(Boolean).join(" · ");

  return (
    <article className="anime-card" style={{ "--card-index": index } as React.CSSProperties}>
      <div className="progress-rail" aria-hidden="true">
        <span style={{ height: `${progress}%` }} />
      </div>
      <div className="cover-frame">
        {anime.coverImageUrl ? (
          // AniList snapshots contain only the remote cover URL saved by the server.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={anime.coverImageUrl} alt={`ภาพปก ${title}`} loading="lazy" />
        ) : (
          <div className="cover-fallback" role="img" aria-label={`ไม่มีภาพปกสำหรับ ${title}`}>
            <span aria-hidden="true">季</span>
          </div>
        )}
        <span className="card-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
      </div>

      <div className="card-copy">
        <p className="card-kicker">{season || "SEASONAL DESK"}</p>
        <h2><Link href={`/anime/${anime.animeId}`}>{title}</Link></h2>
        <p className="watch-status"><span>กำลังดู</span> ตอนที่ <strong>{anime.currentEpisode}</strong> / {totalLabel}</p>

        <div className="card-footer">
          <div className="progress-actions" aria-label={`ปรับตอนของ ${title}`}>
            <form action={updateProgressFormAction}>
              <input type="hidden" name="userAnimeId" value={anime.id} />
              <input type="hidden" name="episode" value={anime.currentEpisode - 1} />
              <button type="submit" disabled={anime.currentEpisode === 0} aria-label={`ลดตอนของ ${title} ลงหนึ่งตอน`}>−</button>
            </form>
            <span className="episode-count" aria-label={`ดูแล้ว ${anime.currentEpisode} จาก ${totalLabel} ตอน`}>
              {anime.currentEpisode}<small>/{totalLabel}</small>
            </span>
            <form action={updateProgressFormAction}>
              <input type="hidden" name="userAnimeId" value={anime.id} />
              <input type="hidden" name="episode" value={anime.currentEpisode + 1} />
              <button type="submit" disabled={anime.totalEpisodes !== null && anime.currentEpisode >= anime.totalEpisodes} aria-label={`เพิ่มตอนของ ${title} หนึ่งตอน`}>+</button>
            </form>
          </div>
          <Link className="detail-link" href={`/anime/${anime.animeId}`}>รายละเอียด <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
    </article>
  );
}
