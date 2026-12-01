import { NextResponse } from "next/server";
import { searchClinicalEvidence } from "@/lib/clinical/public-apis";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  if (!q) {
    return NextResponse.json({ articles: [] });
  }
  try {
    const articles = await searchClinicalEvidence(q);
    return NextResponse.json({ articles });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Literature search failed." },
      { status: 502 },
    );
  }
}
