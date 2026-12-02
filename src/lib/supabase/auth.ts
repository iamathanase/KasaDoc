import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createSupabaseFetch } from "./server";
import type { Database } from "./types";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export interface AuthenticatedContext {
  supabase: SupabaseClient<Database>;
  userId: string;
  claims: Record<string, unknown>;
}

export async function requireSupabaseAuth(request: Request): Promise<AuthenticatedContext> {
  const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const SUPABASE_PUBLISHABLE_KEY =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    const missing = [
      ...(!SUPABASE_URL ? ["SUPABASE_URL"] : []),
      ...(!SUPABASE_PUBLISHABLE_KEY ? ["SUPABASE_PUBLISHABLE_KEY"] : []),
    ];
    throw new AuthError(`Missing Supabase environment variable(s): ${missing.join(", ")}.`, 500);
  }

  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    throw new AuthError("Unauthorized: No authorization header provided", 401);
  }
  if (!authHeader.startsWith("Bearer ")) {
    throw new AuthError("Unauthorized: Only Bearer tokens are supported", 401);
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token || token.split(".").length !== 3) {
    throw new AuthError("Unauthorized: Invalid token", 401);
  }

  const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: {
      fetch: createSupabaseFetch(SUPABASE_PUBLISHABLE_KEY),
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims || !data.claims.sub) {
    throw new AuthError("Unauthorized: Invalid token", 401);
  }

  return {
    supabase,
    userId: data.claims.sub,
    claims: data.claims as Record<string, unknown>,
  };
}

export function apiErrorResponse(error: unknown, fallback = "Request failed.") {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : fallback;
  return NextResponse.json({ error: message }, { status: 400 });
}
