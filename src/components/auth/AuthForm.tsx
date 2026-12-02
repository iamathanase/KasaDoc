"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Info, LoaderCircle, Mail, Stethoscope } from "lucide-react";
import { ClientOnly } from "@/components/providers/ClientOnly";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AuthCapabilities } from "@/app/api/auth/capabilities/route";
import { useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "forgot";

export function AuthForm() {
  return (
    <ClientOnly>
      <AuthFormContent />
    </ClientOnly>
  );
}

function AuthFormContent() {
  const { tr } = useT();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();

  const caps = useQuery({
    queryKey: ["auth-capabilities"],
    queryFn: async () => {
      const r = await fetch("/api/auth/capabilities");
      if (!r.ok) return null;
      return (await r.json()) as AuthCapabilities;
    },
    staleTime: 1000 * 60 * 5,
  });

  const changeMode = (m: Mode) => {
    setMode(m);
    setError("");
    setMessage("");
    setNeedsConfirm(false);
  };

  const signInWithGoogle = async () => {
    setBusy(true);
    setError("");
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth`,
        },
      });
      if (err) throw err;
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Sign-in could not be completed."));
      setBusy(false);
    }
  };

  const resendConfirmation = async () => {
    if (!email.trim()) return;
    setResending(true);
    setError("");
    try {
      const { error: err } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth` },
      });
      if (err) throw err;
      setMessage("Confirmation email re-sent. Check your inbox and spam folder.");
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Could not resend confirmation email."));
    } finally {
      setResending(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    setNeedsConfirm(false);
    try {
      if (mode === "forgot") {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) throw err;
        setMessage("If an account exists, a password reset link has been sent. Check your email.");
      } else if (mode === "signup") {
        if (caps.data?.adminAutoConfirmReady) {
          const res = await fetch("/api/auth/signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password, displayName: name.trim() }),
          });
          const payload = (await res.json().catch(() => ({}))) as { error?: string };
          if (!res.ok) throw new Error(payload.error || "Could not create account.");
          const { error: loginErr } = await supabase.auth.signInWithPassword({ email, password });
          if (loginErr) throw loginErr;
          router.push("/account");
          return;
        }

        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
            data: { display_name: name.trim() },
          },
        });
        if (err) throw err;
        if (data.session) {
          router.push("/account");
        } else {
          setNeedsConfirm(true);
          setMessage("Account created, awaiting email confirmation.");
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) {
          if (err.message.toLowerCase().includes("confirm")) {
            setNeedsConfirm(true);
          }
          throw err;
        }
        router.push("/account");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const showEmailWarning =
    caps.data && !caps.data.mailerAutoconfirm && !caps.data.adminAutoConfirmReady;

  return (
    <main className="flex min-h-dvh flex-col bg-background px-5 py-8">
      <Link href="/" className="flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {tr("Consultation workspace")}
      </Link>
      <div className="m-auto w-full max-w-sm py-8">
        <div className="mb-7 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Stethoscope className="size-6" />
          </span>
          <span className="text-2xl font-semibold">KasaDoc</span>
        </div>
        <h1 className="mb-1.5 text-2xl font-semibold">
          {mode === "signup"
            ? tr("Create staff account")
            : mode === "forgot"
              ? tr("Reset your password")
              : tr("Hospital & Clinician Sign-In")}
        </h1>
        <p className="mb-6 text-sm text-muted-foreground">
          {mode === "forgot"
            ? tr("Enter the email address for your staff account.")
            : tr("For doctors and hospital staff managing queues, admissions, AI notes, and treatment. Patients do not need accounts.")}
        </p>

        {mode !== "forgot" && caps.data?.googleOAuthReady && (
          <div className="mb-6 space-y-3">
            <Button
              variant="outline"
              disabled={busy}
              onClick={signInWithGoogle}
              className="google-signin h-11 w-full"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              {tr("Continue with Google")}
            </Button>
            <div className="flex items-center gap-4 py-1 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              {tr("or email")}
              <span className="h-px flex-1 bg-border" />
            </div>
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="name">{tr("Display name")}</Label>
              <Input
                id="name"
                autoComplete="name"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email">{tr("Email")}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11"
            />
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">{tr("Password")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                minLength={mode === "signup" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11"
              />
              {mode === "signin" && (
                <Button
                  type="button"
                  variant="link"
                  className="h-auto px-0 text-xs"
                  onClick={() => changeMode("forgot")}
                >
                  {tr("Forgot password?")}
                </Button>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-danger-strong">
              {tr(error)}
            </p>
          )}
          {message && (
            <p role="status" className="rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success-strong">
              {tr(message)}
            </p>
          )}

          {needsConfirm && (
            <div className="space-y-2.5 rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-xs text-warning-strong">
              <p className="font-semibold">
                {tr("Not receiving the confirmation email?")}
              </p>
              <p className="leading-relaxed">
                {tr(
                  "This Supabase project requires email confirmation (Confirm email = ON), and its default mailer may not deliver outside configured domains. Configure custom SMTP / disable Confirm email in Supabase Auth, or add SUPABASE_SERVICE_ROLE_KEY to .env for instant sign-up.",
                )}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={resending || !email.trim()}
                onClick={resendConfirmation}
                className="w-full bg-card"
              >
                <Mail className="size-3.5" />
                {resending ? tr("Sending…") : tr("Resend confirmation email")}
              </Button>
            </div>
          )}

          {mode === "signup" && showEmailWarning && !needsConfirm && (
            <p className="flex items-start gap-2 rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                {tr(
                  "Note: Supabase email confirmation is enabled without a custom SMTP or service role key in .env. If no email arrives after signing up, turn off Confirm email in your Supabase Auth settings or add SUPABASE_SERVICE_ROLE_KEY in .env.",
                )}
              </span>
            </p>
          )}

          <Button disabled={busy} className="h-11 w-full">
            {busy && <LoaderCircle className="animate-spin" />}
            {mode === "signup"
              ? tr("Create account")
              : mode === "forgot"
                ? tr("Send reset link")
                : tr("Sign in")}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-muted-foreground">
          {mode === "signin"
            ? tr("New to KasaDoc?")
            : mode === "signup"
              ? tr("Already have an account?")
              : tr("Remembered your password?")}
          <Button
            variant="link"
            onClick={() => changeMode(mode === "signin" ? "signup" : "signin")}
          >
            {mode === "signin" ? tr("Create account") : tr("Sign in")}
          </Button>
        </div>
      </div>
    </main>
  );
}
