import { NextResponse } from "next/server";
import { DEMO_PATIENTS, DEMO_REQUESTS, DEMO_TAG, demoDate } from "@/lib/clinical/demo-seed";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

export async function POST(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const existing = await context.supabase
      .from("patients")
      .select("id")
      .eq("clinician_id", context.userId)
      .ilike("name", `%${DEMO_TAG.replace(/[()]/g, "\\$&")}`)
      .limit(1);
    if (existing.error) throw new Error("Demo data could not be loaded.");
    if (existing.data.length > 0) return NextResponse.json({ added: 0 });

    let added = 0;
    for (const p of DEMO_PATIENTS) {
      const created = await context.supabase
        .from("patients")
        .insert({
          clinician_id: context.userId,
          name: p.name,
          email: p.email,
          transfer_consent: true,
          portal_access: p.email !== "",
          weight_kg: p.weightKg,
          allergy_classes: p.allergies,
          current_med_ids: p.meds,
        })
        .select("id")
        .single();
      if (created.error) throw new Error("Demo data could not be loaded.");
      added++;
      if (p.visits.length) {
        await context.supabase.from("visits").insert(
          p.visits.map((v) => ({
            patient_id: created.data.id,
            clinician_id: context.userId,
            statements: v.statements,
            note: v.note,
            ai_assisted: true,
            vitals: v.vitals,
            diagnoses: v.diagnoses,
            prescriptions: v.prescriptions,
            created_at: demoDate(v.daysAgo),
          })),
        );
      }
      if (p.queue) {
        await context.supabase.from("queue_entries").insert({
          clinician_id: context.userId,
          patient_id: created.data.id,
          reason: p.reason,
          status: p.queue,
          started_at: p.queue === "in_consult" ? new Date().toISOString() : null,
        });
      }
    }
    await context.supabase
      .from("support_requests")
      .insert(DEMO_REQUESTS.map((r) => ({ ...r, user_id: context.userId })));
    return NextResponse.json({ added });
  } catch (error) {
    return apiErrorResponse(error, "Demo data could not be loaded.");
  }
}
