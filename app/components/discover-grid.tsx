"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DiscoverPoster, type EnrichedAnime } from "./discover-poster";

type Props = { firstResults: EnrichedAnime[]; firstHasNextPage: boolean; query: string };
function validPayload(value: unknown): value is { results: EnrichedAnime[]; hasNextPage: boolean } {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  return typeof body.hasNextPage === "boolean" && Array.isArray(body.results) && body.results.every((item) =>
    !!item && typeof item === "object" && Number.isSafeInteger((item as EnrichedAnime).anilistId));
}

export function DiscoverGrid({ firstResults, firstHasNextPage, query }: Props) {
  const [items, setItems] = useState(firstResults);
  const [nextPage, setNextPage] = useState(2);
  const [hasNextPage, setHasNextPage] = useState(firstHasNextPage);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const busy = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (busy.current || !hasNextPage) return;
    busy.current = true; setLoading(true); setError(false);
    abort.current?.abort();
    const controller = new AbortController(); abort.current = controller;
    try {
      const params = new URLSearchParams(query); params.set("page", String(nextPage));
      const response = await fetch(`/api/discover?${params}`, { signal: controller.signal });
      const body: unknown = await response.json();
      if (!response.ok || !validPayload(body)) throw new Error("invalid response");
      setItems((current) => [...new Map([...current, ...body.results].map((item) => [item.anilistId, item])).values()]);
      setHasNextPage(body.hasNextPage); setNextPage((page) => page + 1);
    } catch (cause) { if (!(cause instanceof DOMException && cause.name === "AbortError")) setError(true); }
    finally { if (!controller.signal.aborted) { busy.current = false; setLoading(false); } }
  }, [hasNextPage, nextPage, query]);

  useEffect(() => {
    const node = sentinel.current; if (!node) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void load(); }, { rootMargin: "300px" });
    observer.observe(node); return () => { observer.disconnect(); abort.current?.abort(); busy.current = false; };
  }, [load]);

  return <>
    <div className="result-grid">{items.map((anime, index) => <DiscoverPoster anime={anime} index={index} key={anime.anilistId} />)}</div>
    <div className="discover-grid-status" ref={sentinel} aria-live="polite">
      {loading ? "กำลังโหลด…" : error ? <><span>โหลดรายการต่อไม่สำเร็จ</span><button type="button" onClick={() => void load()}>ลองโหลดอีกครั้ง</button></> : !hasNextPage ? "ครบทุกเรื่องแล้ว" : null}
    </div>
  </>;
}
