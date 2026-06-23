import Image from "next/image";
import Link from "next/link";

import { AddAnimeButton } from "@/app/components/add-anime-button";
import { DiscoverForm } from "@/app/components/discover-form";
import { parseDiscoverQuery, type RawQuery } from "@/lib/catalog-filters";
import { allowedCoverUrl } from "@/lib/dashboard";
import { loadDiscoverResults } from "@/lib/discover";
import { requireUser } from "@/lib/session";

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<RawQuery> }) {
  await requireUser();
  const parsed = parseDiscoverQuery(await searchParams);
  if (!parsed.ok) {
    return <div className="catalog-shell"><header className="catalog-heading"><p className="eyebrow">DISCOVER / ERROR</p><h1>ค้นหาอนิเมะ</h1></header><p className="catalog-alert" role="alert">{parsed.message}</p><Link className="detail-link" href="/discover">ล้างตัวกรองและลองใหม่ <span aria-hidden="true">→</span></Link></div>;
  }

  const discovery = await loadDiscoverResults(parsed.value);
  const results = discovery.ok ? discovery.results : [];

  return (
    <div className="catalog-shell">
      <header className="catalog-heading">
        <p className="eyebrow">DISCOVER / {parsed.value.season} {parsed.value.year}</p>
        <h1>ค้นหาเรื่องถัดไป<br /><em>ของคุณ</em></h1>
        <p>ค้นจาก AniList แล้วเก็บเรื่องที่อยากดูไว้ในคลังส่วนตัว</p>
      </header>
      <DiscoverForm {...parsed.value} />
      {!discovery.ok ? (
        <p className="catalog-alert" role="alert">{discovery.message}</p>
      ) : results.length === 0 ? (
        <section className="catalog-empty" aria-labelledby="no-results"><h2 id="no-results">ยังไม่พบอนิเมะที่ตรงกัน</h2><p>ลองเปลี่ยนชื่อ ฤดูกาล หรือปี แล้วค้นหาอีกครั้ง</p></section>
      ) : (
        <section aria-labelledby="results-title">
          <div className="section-rule"><h2 id="results-title">ผลการค้นหา</h2><span>{results.length} TITLES</span></div>
          <div className="result-grid">
            {results.map((anime, index) => {
              const title = anime.titleEnglish || anime.titleRomaji || anime.titleNative || "ไม่มีชื่อ";
              const cover = allowedCoverUrl(anime.coverImageUrl);
              return <article className="cinema-poster-card" key={anime.anilistId} style={{ "--card-index": index } as React.CSSProperties}>
                <div className="result-cover">{cover ? <Image src={cover} alt={`ภาพปก ${title}`} width={300} height={450} sizes="(max-width: 600px) 42vw, (max-width: 1000px) 28vw, 18vw" /> : <div className="cover-fallback" role="img" aria-label={`ไม่มีภาพปกสำหรับ ${title}`}><span aria-hidden="true">季</span></div>}<span className="card-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span></div>
                <div className="result-copy"><p className="card-kicker">{[anime.season, anime.seasonYear].filter(Boolean).join(" · ")}</p><h2>{title}</h2><p className="result-meta">{[anime.format, anime.totalEpisodes ? `${anime.totalEpisodes} ตอน` : null, anime.airingStatus].filter(Boolean).join(" / ") || "ข้อมูลกำลังอัปเดต"}</p><AddAnimeButton anilistId={anime.anilistId} title={title} /></div>
              </article>;
            })}
          </div>
        </section>
      )}
    </div>
  );
}
