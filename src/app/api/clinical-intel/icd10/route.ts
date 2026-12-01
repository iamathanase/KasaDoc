import { NextResponse } from "next/server";
import { searchIcd10Codes } from "@/lib/clinical/public-apis";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  if (!q) {
    return NextResponse.json({ results: [] });
  }
  try {
    const results = await searchIcd10Codes(q);
    return NextResponse.json({ results });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ICD-10 search failed." },
      { status: 502 },
    );
  }
}
