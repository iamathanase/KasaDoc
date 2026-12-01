import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireSupabaseAuth } from "@/lib/supabase/auth";

export async function GET(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const { data, error } = await context.supabase
      .from("profiles")
      .select("display_name")
      .eq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error("Your profile could not be loaded.");
    const email = context.claims["email"];
    return NextResponse.json({
      displayName: data?.display_name ?? "",
      email: typeof email === "string" ? email : "",
    });
  } catch (error) {
    return apiErrorResponse(error, "Your profile could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireSupabaseAuth(request);
    const body = z
      .object({ displayName: z.string().trim().min(1).max(120) })
      .parse(await request.json());
    const { error } = await context.supabase
      .from("profiles")
      .upsert({ id: context.userId, display_name: body.displayName });
    if (error) throw new Error("Your profile could not be saved.");
    return NextResponse.json({ displayName: body.displayName });
  } catch (error) {
    return apiErrorResponse(error, "Your profile could not be saved.");
  }
}
