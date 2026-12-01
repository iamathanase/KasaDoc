import { NextResponse } from "next/server";
import { fetchPublicHealthSnapshot } from "@/lib/clinical/public-apis";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const country = url.searchParams.get("country")?.trim() || "Ghana";
  try {
    const snapshot = await fetchPublicHealthSnapshot(country);
    return NextResponse.json(snapshot);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Public health lookup failed." },
      { status: 502 },
    );
  }
}
