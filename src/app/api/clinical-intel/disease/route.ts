import { NextResponse } from "next/server";
import { extractMedicalQueries, lookupUniversalDisease } from "@/lib/clinical/disease-intel";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const mode = url.searchParams.get("mode") ?? "direct";

  if (!q) {
    return NextResponse.json({ query: "", extractedTerms: [], profiles: [] });
  }

  try {
    const terms =
      mode === "extract" ? extractMedicalQueries(q, 2) : [q.slice(0, 100)];
    const queries = terms.length > 0 ? terms : [q.slice(0, 100)];
    const profiles = await Promise.all(queries.map((term) => lookupUniversalDisease(term)));
    return NextResponse.json({
      query: q,
      extractedTerms: queries,
      profiles,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Disease knowledge lookup failed." },
      { status: 502 },
    );
  }
}
