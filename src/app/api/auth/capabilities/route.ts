import { NextResponse } from "next/server";

export interface AuthCapabilities {
  supabaseConfigured: boolean;
  emailEnabled: boolean;
  googleOAuthReady: boolean;
  mailerAutoconfirm: boolean;
  adminAutoConfirmReady: boolean;
  phoneEnabled: boolean;
}

export async function GET() {
  const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const SUPABASE_KEY =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return NextResponse.json<AuthCapabilities>({
      supabaseConfigured: false,
      emailEnabled: false,
      googleOAuthReady: false,
      mailerAutoconfirm: false,
      adminAutoConfirmReady: false,
      phoneEnabled: false,
    });
  }

  let emailEnabled = true;
  let mailerAutoconfirm = false;
  let phoneEnabled = false;
  let googleOAuthReady = false;

  const [settingsRes, googleRes] = await Promise.allSettled([
    fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_KEY },
      signal: AbortSignal.timeout(5000),
    }).then((r) => (r.ok ? r.json() : null)),
    fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/authorize?provider=google`, {
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    }),
  ]);

  if (settingsRes.status === "fulfilled" && settingsRes.value) {
    const s = settingsRes.value as {
      external?: { email?: boolean; phone?: boolean };
      mailer_autoconfirm?: boolean;
    };
    emailEnabled = s.external?.email ?? true;
    phoneEnabled = Boolean(s.external?.phone);
    mailerAutoconfirm = Boolean(s.mailer_autoconfirm);
  }

  // GoTrue returns a 302 redirect only when Google OAuth client ID + secret are configured;
  // otherwise it returns 400 "Unsupported provider: missing OAuth secret".
  if (googleRes.status === "fulfilled") {
    googleOAuthReady = googleRes.value.status >= 300 && googleRes.value.status < 400;
  }

  return NextResponse.json<AuthCapabilities>({
    supabaseConfigured: true,
    emailEnabled,
    googleOAuthReady,
    mailerAutoconfirm,
    adminAutoConfirmReady: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    phoneEnabled,
  });
}
