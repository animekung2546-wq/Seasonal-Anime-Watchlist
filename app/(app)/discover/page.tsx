import Link from "next/link";
import { DiscoverForm } from "@/app/components/discover-form";
import { DiscoverGrid } from "@/app/components/discover-grid";
import { discoverAiringStatusMode, parseDiscoverQuery, type RawQuery } from "@/lib/catalog-filters";
import { getDb } from "@/lib/db";
import { loadDiscoverResults } from "@/lib/discover";
import { mergeOwnerProgress } from "@/lib/discover-pagination";
import { listOwnedProgressByAniListIds } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<RawQuery> }) {
  const user = await requireUser();
  const raw = await searchParams;
  const parsed = parseDiscoverQuery(raw);
  if (!parsed.ok) return <div className="catalog-shell"><header className="catalog-heading"><p className="eyebrow">DISCOVER / ERROR</p><h1>ค้นหาอนิเมะ</h1></header><p className="catalog-alert" role="alert">{parsed.message}</p><Link className="detail-link" href="/discover">ล้างตัวกรองและลองใหม่ →</Link></div>;
  const firstQuery = { ...parsed.value, page: 1 };
  const discovery = await loadDiscoverResults(firstQuery);
  const results = discovery.ok ? discovery.results : [];
  const enriched = mergeOwnerProgress(results, listOwnedProgressByAniListIds(getDb(), user.id, results.map((item) => item.anilistId)));
  const query = new URLSearchParams(Object.entries(raw).flatMap(([key, value]) => value === undefined ? [] : Array.isArray(value) ? value.map((item) => [key, item]) : [[key, value]])).toString();
  return <div className="catalog-shell">
    <header className="catalog-heading"><p className="eyebrow">DISCOVER / {parsed.value.season} {parsed.value.year}</p><h1>ค้นหาเรื่องถัดไป<br /><em>ของคุณ</em></h1><p>ค้นจาก AniList แล้วเก็บเรื่องที่อยากดูไว้ในคลังส่วนตัว</p></header>
    <DiscoverForm {...parsed.value} airingStatusMode={discoverAiringStatusMode(raw.airingStatus)} />
    {!discovery.ok ? <p className="catalog-alert" role="alert">{discovery.message}</p> : results.length === 0 ? <section className="catalog-empty" aria-labelledby="no-results"><h2 id="no-results">ยังไม่พบอนิเมะที่ตรงกัน</h2><p>ลองเปลี่ยนชื่อ ฤดูกาล หรือปี แล้วค้นหาอีกครั้ง</p></section> : <section aria-labelledby="results-title"><div className="section-rule"><h2 id="results-title">ผลการค้นหา</h2><span>{results.length}+ TITLES</span></div><DiscoverGrid key={query} firstResults={enriched} firstHasNextPage={discovery.hasNextPage} query={query} /></section>}
  </div>;
}
