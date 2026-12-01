import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server";

const signupSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().max(120).optional(),
});

export async function POST(request: Request) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      {
        error: "Server-side auto-confirm is unavailable (SUPABASE_SERVICE_ROLE_KEY not configured).",
        code: "NO_SERVICE_ROLE",
      },
      { status: 501 },
    );
  }

  try {
    const body = signupSchema.parse(await request.json());
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: body.displayName ? { display_name: body.displayName } : undefined,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (data.user && body.displayName) {
      await supabaseAdmin
        .from("profiles")
        .upsert({ id: data.user.id, display_name: body.displayName });
    }

    return NextResponse.json({ ok: true, userId: data.user?.id });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create account." },
      { status: 400 },
    );
  }
}
