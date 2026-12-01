import { NextResponse } from "next/server";
import { patientIdSchema, patientSchema } from "@/lib/clinical/schemas";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ patientId: string }> },
) {
  try {
    const context = await requireSupabaseAuth(request);
    const { patientId } = patientIdSchema.parse(await params);
    const result = await context.supabase
      .from("patients")
      .select(
        "id,name,email,transfer_consent,portal_access,created_at,weight_kg,allergy_classes,current_med_ids",
      )
      .eq("id", patientId)
      .eq("clinician_id", context.userId)
      .maybeSingle();
    if (result.error || !result.data) {
      throw new Error("This patient is unavailable to your account.");
    }
    return NextResponse.json(result.data);
  } catch (error) {
    return apiErrorResponse(error, "This patient is unavailable to your account.");
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ patientId: string }> },
) {
  try {
    const context = await requireSupabaseAuth(request);
    const { patientId } = patientIdSchema.parse(await params);
    const data = patientSchema.parse(await request.json());
    const result = await context.supabase
      .from("patients")
      .update({
        name: data.name,
        email: data.email,
        transfer_consent: data.transferConsent,
        portal_access: data.portalAccess,
      })
      .eq("id", patientId)
      .eq("clinician_id", context.userId)
      .select("id")
      .maybeSingle();
    if (result.error || !result.data) throw new Error("The patient could not be updated.");
    return NextResponse.json(result.data);
  } catch (error) {
    return apiErrorResponse(error, "The patient could not be updated.");
  }
}
