import Image from "next/image";

import { AddAnimeButton } from "@/app/components/add-anime-button";
import type { AnimeSnapshot } from "@/lib/anilist";
import { allowedCoverUrl } from "@/lib/dashboard";
import type { OwnedProgress } from "@/lib/library";

export type EnrichedAnime = AnimeSnapshot & { ownerProgress?: OwnedProgress };

const statusLabels: Record<string, string> = {
  RELEASING: "กำลังฉาย", FINISHED: "จบแล้ว", NOT_YET_RELEASED: "ยังไม่ฉาย",
  HIATUS: "พักการฉาย", CANCELLED: "ยกเลิกแล้ว",
};

export function formatAiringProgress(status: string | null, total: number | null, next: number | null): string {
  const label = status ? statusLabels[status] ?? status : "ข้อมูลกำลังอัปเดต";
  if (status === "RELEASING" && next !== null) return `${label} · ออกแล้ว ${Math.max(0, next - 1)}/${total ?? "?"} ตอน`;
  if (status === "FINISHED" && total !== null) return `${label} · ${total}/${total} ตอน`;
  return label;
}

export function DiscoverPoster({ anime, index }: { anime: EnrichedAnime; index: number }) {
  const title = anime.titleEnglish || anime.titleRomaji || anime.titleNative || "ไม่มีชื่อ";
  const cover = allowedCoverUrl(anime.coverImageUrl);
  return <article className="cinema-poster-card" style={{ "--card-index": index } as React.CSSProperties}>
    <div className="result-cover">
      {cover ? <Image src={cover} alt={`ภาพปก ${title}`} width={300} height={450} sizes="(max-width: 520px) 92vw, (max-width: 780px) 46vw, 23vw" /> : <div className="cover-fallback" role="img" aria-label={`ไม่มีภาพปกสำหรับ ${title}`}><span aria-hidden="true">◇</span></div>}
      {anime.ownerProgress && <span className="private-progress-badge">ดูถึง {anime.ownerProgress.currentEpisode}/{anime.totalEpisodes ?? "?"}</span>}
      <span className="card-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
    </div>
    <div className="result-copy">
      <p className="card-kicker">{[anime.season, anime.seasonYear].filter(Boolean).join(" · ")}</p>
      <h2>{title}</h2>
      <p className="result-meta">{[anime.format, formatAiringProgress(anime.airingStatus, anime.totalEpisodes, anime.nextAiringEpisode)].filter(Boolean).join(" / ")}</p>
      {anime.ownerProgress ? <p className="saved-title" aria-label={`${title} อยู่ในคลังแล้ว`}>อยู่ในคลังแล้ว ✓</p> : <AddAnimeButton anilistId={anime.anilistId} title={title} />}
    </div>
  </article>;
}
