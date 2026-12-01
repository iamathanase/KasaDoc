import { NextResponse } from "next/server";
import { z } from "zod";
import { transcribeAudioFile } from "@/lib/ai/openai";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

const transcribeSchema = z.object({
  patientId: z.string().uuid(),
  syntheticOnly: z.literal(true),
  language: z.enum(["en", "tw", "fr"]).default("en"),
  file: z
    .instanceof(Blob)
    .refine((f) => f.size > 0 && f.size <= 24 * 1024 * 1024, "Recordings must be under 24 MB."),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ patientId: string }> },
) {
  try {
    const context = await requireSupabaseAuth(request);
    const { patientId } = await params;
    const value = await request.formData();
    const data = transcribeSchema.parse({
      patientId: value.get("patientId") ?? patientId,
      syntheticOnly: value.get("syntheticOnly") === "true",
      language: value.get("language") ?? undefined,
      file: value.get("file"),
    });

    const patient = await context.supabase
      .from("patients")
      .select("id")
      .eq("id", data.patientId)
      .eq("clinician_id", context.userId)
      .maybeSingle();
    if (patient.error || !patient.data) {
      throw new Error("This patient is unavailable to your account.");
    }

    const result = await transcribeAudioFile(data.file, data.language);
    return NextResponse.json(result);
  } catch (error) {
    return apiErrorResponse(error, "Transcription failed.");
  }
}
