import { NextResponse } from "next/server";
import { safetySchema } from "@/lib/clinical/schemas";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ patientId: string }> },
) {
  try {
    const context = await requireSupabaseAuth(request);
    const { patientId } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const data = safetySchema.parse({ ...body, patientId });
    const result = await context.supabase
      .from("patients")
      .update({
        weight_kg: data.weightKg,
        allergy_classes: data.allergyGroups,
        current_med_ids: data.currentMedIds,
      })
      .eq("id", data.patientId)
      .eq("clinician_id", context.userId)
      .select("id")
      .maybeSingle();
    if (result.error || !result.data) throw new Error("Safety details could not be saved.");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error, "Safety details could not be saved.");
  }
}
