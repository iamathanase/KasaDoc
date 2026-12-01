import { NextResponse } from "next/server";
import { generateSoapDraft } from "@/lib/ai/openai";
import { aiDraftSchema, HISTORY_PAGE_SIZE } from "@/lib/clinical/schemas";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ patientId: string }> },
) {
  try {
    const context = await requireSupabaseAuth(request);
    const { patientId } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const data = aiDraftSchema.parse({ ...body, patientId });

    const patient = await context.supabase
      .from("patients")
      .select("id")
      .eq("id", data.patientId)
      .eq("clinician_id", context.userId)
      .maybeSingle();
    if (patient.error || !patient.data) {
      throw new Error("This patient is unavailable to your account.");
    }

    const history = await context.supabase
      .from("visits")
      .select("statements,note,created_at", { count: "exact" })
      .eq("patient_id", data.patientId)
      .eq("clinician_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(HISTORY_PAGE_SIZE);
    if (history.error) {
      throw new Error("Previous visits could not be loaded. AI drafting was not started.");
    }

    const draft = await generateSoapDraft(data.statements, history.data);
    return NextResponse.json({
      ...draft,
      historyUsed: history.data.length,
      historyTotal: history.count ?? 0,
    });
  } catch (error) {
    return apiErrorResponse(error, "AI drafting failed.");
  }
}
