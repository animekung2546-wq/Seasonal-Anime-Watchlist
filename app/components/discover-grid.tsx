"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { initialPagination, paginationFailure, paginationSuccess, validDiscoverPayload, type EnrichedAnime } from "@/lib/discover-client";
import { DiscoverPoster } from "./discover-poster";

type Props = { firstResults: EnrichedAnime[]; firstHasNextPage: boolean; query: string };
export function DiscoverGrid({ firstResults, firstHasNextPage, query }: Props) {
  const [state, setState] = useState(() => initialPagination(firstResults, firstHasNextPage));
  const { items, nextPage, hasNextPage, loading, error } = state;
  const busy = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (busy.current || !hasNextPage) return;
    busy.current = true; setState((current) => ({ ...current, loading: true, error: false }));
    abort.current?.abort();
    const controller = new AbortController(); abort.current = controller;
    try {
      const params = new URLSearchParams(query); params.set("page", String(nextPage));
      const response = await fetch(`/api/discover?${params}`, { signal: controller.signal });
      const body: unknown = await response.json();
      if (!response.ok || !validDiscoverPayload(body)) throw new Error("invalid response");
      setState((current) => paginationSuccess(current, body.results, body.hasNextPage));
    } catch (cause) { if (!(cause instanceof DOMException && cause.name === "AbortError")) setState(paginationFailure); }
    finally { if (!controller.signal.aborted) busy.current = false; }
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
