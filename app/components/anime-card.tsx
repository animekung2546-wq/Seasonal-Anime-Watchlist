import Link from "next/link";
import Image from "next/image";

import { ProgressControls } from "@/app/components/progress-controls";
import { allowedCoverUrl, progressPercent } from "@/lib/dashboard";
import type { LibraryRow } from "@/lib/library";

type AnimeCardProps = { anime: LibraryRow; index: number; variant: "spotlight" | "queue" };

export function AnimeCard({ anime, index, variant }: AnimeCardProps) {
  const title = anime.titleEnglish || anime.titleRomaji || anime.titleNative || "ไม่มีชื่อ";
  const progress = progressPercent(anime.currentEpisode, anime.totalEpisodes);
  const totalLabel = anime.totalEpisodes === null ? "?" : anime.totalEpisodes;
  const season = [anime.season, anime.seasonYear].filter(Boolean).join(" · ");
  const coverUrl = allowedCoverUrl(anime.coverImageUrl);

  return (
    <article
      className={`anime-card anime-card--${variant}`}
      role={variant === "queue" ? "listitem" : undefined}
      style={{ "--card-index": index } as React.CSSProperties}
    >
      <div className="progress-rail" aria-hidden="true">
        <span style={{ height: `${progress}%` }} />
      </div>
      <div className="cover-frame">
        {coverUrl ? (
          <Image
            src={coverUrl}
            alt={`ภาพปก ${title}`}
            width={300}
            height={450}
            sizes={variant === "spotlight" ? "(max-width: 520px) 100vw, (max-width: 780px) 42vw, 34vw" : "(max-width: 520px) 34vw, (max-width: 780px) 30vw, 15vw"}
          />
        ) : (
          <div className="cover-fallback" role="img" aria-label={`ไม่มีภาพปกสำหรับ ${title}`}>
            <span aria-hidden="true">季</span>
          </div>
        )}
        <span className="card-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
      </div>

      <div className="card-copy">
        <p className="card-kicker">{season || "SEASONAL DESK"}</p>
        <h3 className="card-title"><Link href={`/anime/${anime.animeId}`}>{title}</Link></h3>
        <p className="watch-status"><span>กำลังดู</span> ตอนที่ <strong>{anime.currentEpisode}</strong> / {totalLabel}</p>

        <div className="card-footer">
          <ProgressControls
            userAnimeId={anime.id}
            currentEpisode={anime.currentEpisode}
            totalEpisodes={anime.totalEpisodes}
            title={title}
          />
          <Link className="detail-link" href={`/anime/${anime.animeId}`}>รายละเอียด <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
    </article>
  );
}
