import { NextResponse } from "next/server";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

export async function GET(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    if (context.claims["aal"] !== "aal2") {
      throw new Error("Enter your 6-digit code to open your records.");
    }
    const email =
      typeof context.claims["email"] === "string" ? context.claims["email"].toLowerCase() : "";
    if (!email) return NextResponse.json({ records: [] });

    const patients = await context.supabase
      .from("patients")
      .select("id,name,email")
      .eq("portal_access", true)
      .ilike("email", email.replace(/[%_\\]/g, "\\$&"))
      .limit(20);
    if (patients.error) throw new Error("Your records could not be loaded.");
    const own = patients.data.filter((p) => p.email.toLowerCase() === email);
    if (own.length === 0) return NextResponse.json({ records: [] });

    const visits = await context.supabase
      .from("visits")
      .select("id,patient_id,statements,note,ai_assisted,created_at")
      .in(
        "patient_id",
        own.map((p) => p.id),
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (visits.error) throw new Error("Your visit history could not be loaded.");

    return NextResponse.json({
      records: own.map((p) => ({
        id: p.id,
        name: p.name,
        visits: visits.data.filter((v) => v.patient_id === p.id),
      })),
    });
  } catch (error) {
    return apiErrorResponse(error, "Your records could not be loaded.");
  }
}
