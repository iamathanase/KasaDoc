import { NextResponse } from "next/server";
import { lookupDrugMonograph } from "@/lib/clinical/public-apis";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  if (!q) {
    return NextResponse.json({ error: "Provide a drug name with ?q=..." }, { status: 400 });
  }
  try {
    const data = await lookupDrugMonograph(q);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Drug lookup failed." },
      { status: 502 },
    );
  }
}
