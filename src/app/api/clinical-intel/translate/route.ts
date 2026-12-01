import { NextResponse } from "next/server";
import { z } from "zod";
import { translateMedicalInstruction } from "@/lib/clinical/public-apis";

const schema = z.object({
  text: z.string().trim().min(1).max(500),
  from: z.enum(["en", "fr"]).default("en"),
  to: z.enum(["en", "fr"]).default("fr"),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const result = await translateMedicalInstruction(body.text, body.from, body.to);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Translation failed." },
      { status: 400 },
    );
  }
}
