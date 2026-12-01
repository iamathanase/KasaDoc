import { NextResponse } from "next/server";
import { supportRequestSchema } from "@/lib/api/portal";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

export async function GET(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const r = await context.supabase
      .from("support_requests")
      .select("id,category,subject,status,created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (r.error) throw new Error("Your requests could not be loaded.");
    return NextResponse.json(r.data);
  } catch (error) {
    return apiErrorResponse(error, "Your requests could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const data = supportRequestSchema.parse(await request.json());
    const r = await context.supabase
      .from("support_requests")
      .insert({ user_id: context.userId, ...data })
      .select("id")
      .single();
    if (r.error) throw new Error("Your request could not be sent.");
    return NextResponse.json(r.data);
  } catch (error) {
    return apiErrorResponse(error, "Your request could not be sent.");
  }
}
