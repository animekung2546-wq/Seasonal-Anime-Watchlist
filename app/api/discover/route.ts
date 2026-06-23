import { NextRequest, NextResponse } from "next/server";

import { parseDiscoverQuery } from "@/lib/catalog-filters";
import { getDb } from "@/lib/db";
import { loadDiscoverResults } from "@/lib/discover";
import { mergeOwnerProgress, searchParamsToRawQuery } from "@/lib/discover-pagination";
import { listOwnedProgressByAniListIds } from "@/lib/library";
import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const user = await requireUser();
  const parsed = parseDiscoverQuery(searchParamsToRawQuery(request.nextUrl.searchParams));
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.message }, { status: 400 });
  }

  const discovery = await loadDiscoverResults(parsed.value);
  if (!discovery.ok) {
    return NextResponse.json({ error: "AniList unavailable" }, { status: 503 });
  }

  try {
    const progress = listOwnedProgressByAniListIds(
      getDb(),
      user.id,
      discovery.results.map(({ anilistId }) => anilistId),
    );
    return NextResponse.json({
      results: mergeOwnerProgress(discovery.results, progress),
      hasNextPage: discovery.hasNextPage,
    });
  } catch {
    return NextResponse.json({ error: "Unable to load discover results" }, { status: 500 });
  }
}
