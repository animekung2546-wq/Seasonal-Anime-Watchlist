import Image from "next/image";
import { notFound } from "next/navigation";

import { NoteForm } from "@/app/components/note-form";
import { ProgressForm } from "@/app/components/progress-form";
import { RatingForm } from "@/app/components/rating-form";
import { StatusForm } from "@/app/components/status-form";
import { formatRatingAggregate, shouldSuggestCompleted } from "@/lib/anime-detail";
import { allowedCoverUrl } from "@/lib/dashboard";
import { getDb } from "@/lib/db";
import { getAnimeDetail, getRatingAggregate } from "@/lib/library";
import { requireUser } from "@/lib/session";

const statusLabels = { PLANNING: "วางแผนดู", WATCHING: "กำลังดู", COMPLETED: "ดูจบแล้ว", ON_HOLD: "พักไว้", DROPPED: "เลิกดู" } as const;

export default async function AnimeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const database = getDb();
  const item = getAnimeDetail(database, user.id, id);
  if (!item) notFound();
  const aggregate = getRatingAggregate(database, item.animeId);
  const title = item.titleEnglish || item.titleRomaji || item.titleNative || "ไม่มีชื่อ";
  const cover = allowedCoverUrl(item.coverImageUrl);
  return <div className="detail-shell">
    <header className="detail-hero">
      <div className="detail-cover">{cover ? <Image src={cover} alt={`ภาพปก ${title}`} width={500} height={750} priority sizes="(max-width: 700px) 45vw, 24rem" /> : <div className="cover-fallback" role="img" aria-label={`ไม่มีภาพปกสำหรับ ${title}`}><span aria-hidden="true">映</span></div>}</div>
      <div className="detail-heading"><p className="eyebrow">PRIVATE WATCH FILE / {item.season ?? "—"} {item.seasonYear ?? ""}</p><h1>{title}</h1>{item.titleRomaji !== title && <p className="detail-alt-title">{item.titleRomaji}</p>}<dl className="detail-stats"><div><dt>ตอน</dt><dd>{item.currentEpisode} / {item.totalEpisodes ?? "?"}</dd></div><div><dt>สถานะ</dt><dd>{statusLabels[item.status]}</dd></div><div><dt>คะแนนของคุณ</dt><dd>{item.score === null ? "ยังไม่ให้" : `${item.score} / 10`}</dd></div><div><dt>คะแนนรวม</dt><dd>{formatRatingAggregate(aggregate)}</dd></div></dl><p className="detail-meta">{[item.format, item.airingStatus, item.titleNative].filter(Boolean).join(" · ")}</p></div>
    </header>
    <section className="detail-editor" aria-labelledby="detail-editor-title"><div className="section-rule"><h2 id="detail-editor-title">บันทึกการรับชม</h2><span>OWNER ONLY</span></div><div className="detail-form-grid detail-control-console"><ProgressForm userAnimeId={item.id} currentEpisode={item.currentEpisode} totalEpisodes={item.totalEpisodes} /><StatusForm userAnimeId={item.id} status={item.status} suggestCompleted={shouldSuggestCompleted(item.currentEpisode, item.totalEpisodes, item.status)} /><RatingForm userAnimeId={item.id} score={item.score} /><NoteForm userAnimeId={item.id} note={item.privateNote} /></div></section>
  </div>;
}
