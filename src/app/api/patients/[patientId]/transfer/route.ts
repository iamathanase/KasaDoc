import { NextResponse } from "next/server";
import { buildFhirBundle, formatTransfer, patientIdSchema } from "@/lib/clinical/schemas";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ patientId: string }> },
) {
  try {
    const context = await requireSupabaseAuth(request);
    const { patientId } = patientIdSchema.parse(await params);
    const patient = await context.supabase
      .from("patients")
      .select("id,name,email,transfer_consent")
      .eq("id", patientId)
      .eq("clinician_id", context.userId)
      .maybeSingle();
    if (patient.error || !patient.data) {
      throw new Error("This patient is unavailable to your account.");
    }
    if (!patient.data.transfer_consent) {
      throw new Error("Patient permission is required before exporting records.");
    }
    const result = await context.supabase
      .from("visits")
      .select("statements,note,created_at", { count: "exact" })
      .eq("patient_id", patientId)
      .eq("clinician_id", context.userId)
      .order("created_at", { ascending: true })
      .limit(500);
    if (result.error) throw new Error("The record could not be prepared.");
    if ((result.count ?? 0) > 500) {
      throw new Error(
        "This history exceeds the single-export limit. Arrange a complete records transfer with your clinic.",
      );
    }
    return NextResponse.json({
      text: formatTransfer(patient.data.name, result.data),
      fhir: JSON.stringify(buildFhirBundle(patient.data, result.data), null, 2),
      count: result.data.length,
    });
  } catch (error) {
    return apiErrorResponse(error, "The record could not be prepared.");
  }
}
