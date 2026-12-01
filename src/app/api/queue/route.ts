import { NextResponse } from "next/server";
import { z } from "zod";
import { patientIdSchema } from "@/lib/clinical/schemas";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

export async function GET(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const result = await context.supabase
      .from("queue_entries")
      .select("id,patient_id,status,reason,checked_in_at,started_at,finished_at,patients(name)")
      .eq("clinician_id", context.userId)
      .gte("checked_in_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString())
      .order("checked_in_at")
      .limit(200);
    if (result.error) throw new Error("Today's queue could not be loaded.");
    return NextResponse.json(
      result.data.map((e) => ({
        id: e.id,
        patientId: e.patient_id,
        name: e.patients?.name ?? "Patient",
        status: e.status as "waiting" | "in_consult" | "done",
        reason: e.reason,
        checkedInAt: e.checked_in_at,
        startedAt: e.started_at,
        finishedAt: e.finished_at,
      })),
    );
  } catch (error) {
    return apiErrorResponse(error, "Today's queue could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const data = patientIdSchema
      .extend({ reason: z.string().trim().max(200).default("") })
      .parse(await request.json());
    const open = await context.supabase
      .from("queue_entries")
      .select("id")
      .eq("patient_id", data.patientId)
      .eq("clinician_id", context.userId)
      .neq("status", "done")
      .limit(1);
    if (open.data?.length) throw new Error("This patient is already in today's queue.");
    const result = await context.supabase
      .from("queue_entries")
      .insert({ patient_id: data.patientId, clinician_id: context.userId, reason: data.reason })
      .select("id")
      .single();
    if (result.error) throw new Error("The patient could not be checked in.");
    return NextResponse.json(result.data);
  } catch (error) {
    return apiErrorResponse(error, "The patient could not be checked in.");
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const data = z
      .object({ id: z.string().uuid(), status: z.enum(["waiting", "in_consult", "done"]) })
      .parse(await request.json());
    const now = new Date().toISOString();
    const patch =
      data.status === "in_consult"
        ? { status: data.status, started_at: now }
        : data.status === "done"
          ? { status: data.status, finished_at: now }
          : { status: data.status, started_at: null };
    const result = await context.supabase
      .from("queue_entries")
      .update(patch)
      .eq("id", data.id)
      .eq("clinician_id", context.userId)
      .select("id")
      .maybeSingle();
    if (result.error || !result.data) throw new Error("The queue could not be updated.");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error, "The queue could not be updated.");
  }
}
