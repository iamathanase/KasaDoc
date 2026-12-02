import { NextResponse } from "next/server";
import { z } from "zod";
import { translateTextToEnglish } from "@/lib/ai/openai";
import { translateMedicalInstruction } from "@/lib/clinical/public-apis";

const schema = z.object({
  text: z.string().trim().min(1).max(2000),
  from: z.enum(["en", "tw", "fr"]).default("en"),
  to: z.enum(["en", "fr"]).default("fr"),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    if (body.to === "en") {
      const translatedText = await translateTextToEnglish(body.text, body.from);
      return NextResponse.json({
        sourceText: body.text,
        translatedText,
        from: body.from,
        to: body.to,
        provider: "Kasa AI / MyMemory",
      });
    }
    const fromLang = body.from === "tw" ? "en" : body.from;
    const result = await translateMedicalInstruction(body.text.slice(0, 500), fromLang, body.to);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Translation failed." },
      { status: 400 },
    );
  }
}
