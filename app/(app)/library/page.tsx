import Image from "next/image";
import Link from "next/link";

import { LibraryFilters } from "@/app/components/library-filters";
import { parseLibraryQuery, type RawQuery } from "@/lib/catalog-filters";
import { allowedCoverUrl } from "@/lib/dashboard";
import { getDb } from "@/lib/db";
import { listLibrary } from "@/lib/library";
import { requireUser } from "@/lib/session";

const statusLabels: Record<string, string> = { PLANNING: "วางแผนดู", WATCHING: "กำลังดู", COMPLETED: "ดูจบแล้ว", ON_HOLD: "พักไว้", DROPPED: "เลิกดู" };

export default async function LibraryPage({ searchParams }: { searchParams: Promise<RawQuery> }) {
  const user = await requireUser();
  const parsed = parseLibraryQuery(await searchParams);
  if (!parsed.ok) return <div className="catalog-shell"><header className="catalog-heading"><p className="eyebrow">LIBRARY / ERROR</p><h1>คลังของคุณ</h1></header><p className="catalog-alert" role="alert">{parsed.message}</p><Link className="detail-link" href="/library">ล้างตัวกรองและกลับไปคลัง <span aria-hidden="true">→</span></Link></div>;
  const anime = listLibrary(getDb(), user.id, parsed.value);
  const filtered = Object.keys(parsed.value).length > 0;

  return <div className="catalog-shell">
    <header className="catalog-heading"><p className="eyebrow">PRIVATE LIBRARY / {String(anime.length).padStart(2, "0")}</p><h1>คลังอนิเมะ<br /><em>ส่วนตัว</em></h1><p>ทุกเรื่อง ทุกสถานะ และคะแนนของคุณ อยู่บนโต๊ะเดียวกัน</p></header>
    <LibraryFilters filters={parsed.value} />
    {anime.length === 0 ? <section className="catalog-empty" aria-labelledby="empty-library"><h2 id="empty-library">{filtered ? "ไม่พบเรื่องที่ตรงกับตัวกรอง" : "คลังของคุณยังว่าง"}</h2><p>{filtered ? "ลองล้างหรือเปลี่ยนตัวกรองเพื่อดูรายการอื่น" : "ไปค้นหาอนิเมะแล้วเพิ่มเรื่องแรกเข้าคลัง"}</p><Link href={filtered ? "/library" : "/discover"}>{filtered ? "ล้างตัวกรอง" : "ค้นหาอนิเมะ"} <span aria-hidden="true">→</span></Link></section> : <section aria-labelledby="library-results"><div className="section-rule"><h2 id="library-results">รายการในคลัง</h2><span>{anime.length} TITLES</span></div><div className="library-grid">{anime.map((item, index) => {
      const title = item.titleEnglish || item.titleRomaji || item.titleNative || "ไม่มีชื่อ";
      const cover = allowedCoverUrl(item.coverImageUrl);
      return <article className="library-poster-card" key={item.id} style={{ "--card-index": index } as React.CSSProperties}><Link className="library-cover" href={`/anime/${item.animeId}`}>{cover ? <Image src={cover} alt={`ภาพปก ${title}`} width={300} height={450} sizes="(max-width: 520px) 100vw, (max-width: 900px) 50vw, 25vw" /> : <div className="cover-fallback" role="img" aria-label={`ไม่มีภาพปกสำหรับ ${title}`}><span aria-hidden="true">季</span></div>}</Link><div className="library-copy"><p className="card-kicker">{statusLabels[item.status]}</p><h2><Link href={`/anime/${item.animeId}`}>{title}</Link></h2><dl><div><dt>ตอน</dt><dd>{item.currentEpisode} / {item.totalEpisodes ?? "?"}</dd></div><div><dt>คะแนนส่วนตัว</dt><dd>{item.score ? `${item.score}/10` : "ยังไม่ให้คะแนน"}</dd></div></dl></div></article>;
    })}</div></section>}
  </div>;
}
