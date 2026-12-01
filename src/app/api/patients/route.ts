import { NextResponse } from "next/server";
import { z } from "zod";
import { patientSchema } from "@/lib/clinical/schemas";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(0).max(100000).default(0),
  search: z.string().trim().max(120).default(""),
});

export async function GET(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const url = new URL(request.url);
    const data = listQuerySchema.parse({
      page: url.searchParams.get("page") ?? 0,
      search: url.searchParams.get("search") ?? "",
    });
    let query = context.supabase
      .from("patients")
      .select("id,name,email,created_at", { count: "exact" })
      .eq("clinician_id", context.userId)
      .order("created_at", { ascending: false })
      .order("id");
    if (data.search) {
      query = query.ilike("name", `%${data.search.replace(/[%_\\]/g, "\\$&")}%`);
    }
    const result = await query.range(data.page * 20, data.page * 20 + 19);
    if (result.error) throw new Error("Patient records could not be loaded.");
    return NextResponse.json({ patients: result.data, count: result.count ?? 0 });
  } catch (error) {
    return apiErrorResponse(error, "Patient records could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const data = patientSchema.parse(await request.json());
    const result = await context.supabase
      .from("patients")
      .insert({
        clinician_id: context.userId,
        name: data.name,
        email: data.email,
        transfer_consent: data.transferConsent,
        portal_access: data.portalAccess,
      })
      .select("id")
      .single();
    if (result.error) throw new Error("The patient could not be saved.");
    return NextResponse.json(result.data);
  } catch (error) {
    return apiErrorResponse(error, "The patient could not be saved.");
  }
}
