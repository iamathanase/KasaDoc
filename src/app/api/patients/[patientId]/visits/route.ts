import { NextResponse } from "next/server";
import { z } from "zod";
import { HISTORY_PAGE_SIZE, patientIdSchema, visitSchema } from "@/lib/clinical/schemas";
import { prescriptionConflict, prescriptionLine } from "@/lib/clinical/formulary";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

const pageSchema = z.object({ page: z.coerce.number().int().min(0).max(100000).default(0) });

export async function GET(
  request: Request,
  { params }: { params: Promise<{ patientId: string }> },
) {
  try {
    const context = await requireSupabaseAuth(request);
    const { patientId } = patientIdSchema.parse(await params);
    const url = new URL(request.url);
    const { page } = pageSchema.parse({ page: url.searchParams.get("page") ?? 0 });
    const result = await context.supabase
      .from("visits")
      .select("id,statements,note,ai_assisted,created_at,vitals,diagnoses,prescriptions", {
        count: "exact",
      })
      .eq("patient_id", patientId)
      .eq("clinician_id", context.userId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(page * HISTORY_PAGE_SIZE, (page + 1) * HISTORY_PAGE_SIZE - 1);
    if (result.error) throw new Error("Visit history could not be loaded.");
    return NextResponse.json({ visits: result.data, count: result.count ?? 0 });
  } catch (error) {
    return apiErrorResponse(error, "Visit history could not be loaded.");
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ patientId: string }> },
) {
  try {
    const context = await requireSupabaseAuth(request);
    const { patientId } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const data = visitSchema.parse({ ...body, patientId });

    const patient = await context.supabase
      .from("patients")
      .select("weight_kg,allergy_classes,current_med_ids")
      .eq("id", data.patientId)
      .eq("clinician_id", context.userId)
      .maybeSingle();
    if (patient.error || !patient.data) {
      throw new Error("This patient is unavailable to your account.");
    }

    const profile = {
      allergyGroups: patient.data.allergy_classes,
      currentMedIds: patient.data.current_med_ids,
    };
    const lines = [];
    for (const id of data.prescriptions) {
      const conflict = prescriptionConflict(
        id,
        profile,
        data.prescriptions.filter((x) => x !== id),
      );
      if (conflict) throw new Error(`Blocked: ${conflict.title}. ${conflict.detail}`);
      const line = prescriptionLine(
        id,
        patient.data.weight_kg === null ? null : Number(patient.data.weight_kg),
      );
      if (line) lines.push(line);
    }

    const result = await context.supabase
      .from("visits")
      .insert({
        patient_id: data.patientId,
        clinician_id: context.userId,
        statements: data.statements,
        note: data.note,
        ai_assisted: data.aiAssisted,
        vitals: data.vitals,
        diagnoses: data.diagnoses,
        prescriptions: lines,
      })
      .select("id")
      .single();
    if (result.error)
      throw new Error("The visit could not be saved. Your text is still available.");

    await context.supabase
      .from("queue_entries")
      .update({ status: "done", finished_at: new Date().toISOString() })
      .eq("patient_id", data.patientId)
      .eq("clinician_id", context.userId)
      .neq("status", "done");

    return NextResponse.json(result.data);
  } catch (error) {
    return apiErrorResponse(error, "The visit could not be saved.");
  }
}
