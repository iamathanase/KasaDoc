"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  KeyRound,
  LifeBuoy,
  LoaderCircle,
  LogOut,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { AppBottomNav } from "@/components/layout/AppBottomNav";
import { AppTopNav } from "@/components/layout/AppTopNav";
import { ClientOnly } from "@/components/providers/ClientOnly";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccountSession } from "@/hooks/useAccountSession";
import { getMyHealthRecords, type PortalRecord } from "@/lib/api/portal";
import { DEMO_PORTAL_RECORDS } from "@/lib/clinical/demo-seed";
import { LanguageSwitcher, useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";

type Stage = "loading" | "signin" | "enroll" | "verify" | "records";

export function PatientPortal() {
  return (
    <ClientOnly>
      <PatientPortalContent />
    </ClientOnly>
  );
}

function PatientPortalContent() {
  const { tr } = useT();
  const [demo, setDemo] = useState(false);
  const user = useAccountSession();
  const queryClient = useQueryClient();
  const [stage, setStage] = useState<Stage>("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");
  const [factorId, setFactorId] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [records, setRecords] = useState<PortalRecord[]>([]);

  const resolve = useCallback(async () => {
    setError("");
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) {
      setStage("signin");
      return;
    }
    const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal.data?.currentLevel === "aal2") {
      try {
        setRecords((await getMyHealthRecords()).records);
        setStage("records");
      } catch (e) {
        setError(e instanceof Error ? e.message : tr("Records unavailable."));
        setStage("records");
      }
      return;
    }
    const factors = await supabase.auth.mfa.listFactors();
    const verified = factors.data?.totp.find((f) => f.status === "verified");
    if (verified) {
      setFactorId(verified.id);
      setStage("verify");
      return;
    }
    for (const f of factors.data?.all ?? []) {
      if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    const enrolled = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "KasaDoc authenticator",
    });
    if (enrolled.error) {
      setError("Code setup could not start. Please try again.");
      setStage("signin");
      return;
    }
    setFactorId(enrolled.data.id);
    setQr(enrolled.data.totp.qr_code);
    setSecret(enrolled.data.totp.secret);
    setStage("enroll");
  }, [tr]);

  useEffect(() => {
    void resolve();
  }, [resolve, user?.id]);

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (creating) {
        const capRes = await fetch("/api/auth/capabilities").then((r) =>
          r.ok ? r.json() : null,
        );
        if (capRes?.adminAutoConfirmReady) {
          const sRes = await fetch("/api/auth/signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const sJson = (await sRes.json().catch(() => ({}))) as { error?: string };
          if (!sRes.ok) throw new Error(sJson.error || "Sign-up failed.");
          const { error: loginErr } = await supabase.auth.signInWithPassword({ email, password });
          if (loginErr) throw loginErr;
        } else {
          const { data, error: err } = await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/portal` },
          });
          if (err) throw err;
          if (!data.session) {
            setMessage(
              "Account created. If your Supabase project requires email confirmation and no email arrives, turn off Confirm email in Supabase Auth or configure SMTP / SUPABASE_SERVICE_ROLE_KEY.",
            );
            return;
          }
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      }
      await resolve();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Sign-in failed."));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }
    setBusy(true);
    setError("");
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    setBusy(false);
    setCode("");
    if (err) {
      setError("That code didn't match. Codes change every 30 seconds — try the current one.");
      return;
    }
    await resolve();
  };

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    setRecords([]);
    await supabase.auth.signOut();
    setStage("signin");
  };

  return (
    <main className="min-h-dvh bg-background pb-24 md:pb-10">
      <AppTopNav
        rightSlot={
          stage !== "signin" &&
          stage !== "loading" && (
            <Button variant="ghost" size="sm" onClick={signOut} className="h-8 px-2 text-xs">
              <LogOut className="size-3.5" />
              {tr("Sign out")}
            </Button>
          )
        }
      />
      <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold">{tr("Patient portal")}</h1>
            <p className="text-sm text-muted-foreground">
              {tr("Your visit history, protected by a 6-digit code.")}
            </p>
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="mb-5 border-l-2 border-destructive bg-destructive/10 p-3 text-sm text-danger-strong"
          >
            {tr(error)}
          </p>
        )}
        {message && (
          <p role="status" className="mb-5 text-sm text-success-strong">
            {tr(message)}
          </p>
        )}
        {stage === "loading" && <LoaderCircle className="animate-spin text-primary" />}
        {stage === "signin" && (
          <form onSubmit={signIn} className="max-w-sm space-y-5">
            <div className="space-y-2">
              <Label htmlFor="portal-email">{tr("Email")}</Label>
              <Input
                id="portal-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="portal-password">{tr("Password")}</Label>
              <Input
                id="portal-password"
                type="password"
                autoComplete={creating ? "new-password" : "current-password"}
                required
                minLength={creating ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11"
              />
            </div>
            <Button disabled={busy} className="h-11 w-full">
              {busy && <LoaderCircle className="animate-spin" />}
              {creating ? tr("Create patient account") : tr("Continue")}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {creating ? tr("Already registered?") : tr("First time here?")}
              <Button type="button" variant="link" onClick={() => setCreating(!creating)}>
                {creating ? tr("Sign in") : tr("Create account")}
              </Button>
            </p>
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              onClick={() => {
                setDemo(true);
                setRecords(DEMO_PORTAL_RECORDS);
                setStage("records");
              }}
            >
              {tr("Preview demo portal")}
            </Button>
            <p className="text-xs text-muted-foreground">
              {tr("Use the same email your clinic saved. Forgot your password?")}{" "}
              <Link href="/auth" className="underline">
                {tr("Reset it here")}
              </Link>
              .
            </p>
          </form>
        )}
        {stage === "enroll" && (
          <form onSubmit={verify} className="max-w-sm space-y-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <Smartphone className="size-4 text-primary" />
              {tr("Set up your sign-in code")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {tr(
                "Scan this with Google Authenticator, Microsoft Authenticator or any authenticator app, then type the 6-digit code it shows.",
              )}
            </p>
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qr}
                alt={tr("Authenticator setup QR code")}
                className="size-48 rounded-lg border border-border bg-white p-2"
              />
            )}
            <p className="break-all text-xs text-muted-foreground">
              {tr("Can't scan? Enter this key:")} <span className="font-mono">{secret}</span>
            </p>
            <CodeField code={code} setCode={setCode} busy={busy} />
          </form>
        )}
        {stage === "verify" && (
          <form onSubmit={verify} className="max-w-sm space-y-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <KeyRound className="size-4 text-primary" />
              {tr("Enter your authentication code")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {tr("Open your authenticator app and enter the current 6-digit KasaDoc code.")}
            </p>
            <CodeField code={code} setCode={setCode} busy={busy} />
          </form>
        )}
        {demo && stage === "records" && (
          <p className="mb-5 rounded-xl border border-warning/25 bg-warning/10 p-3 text-sm text-warning-strong">
            {tr("Demo preview with a fictional patient.")}{" "}
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={() => {
                setDemo(false);
                setRecords([]);
                setStage("signin");
              }}
            >
              {tr("Exit demo")}
            </Button>
          </p>
        )}
        {stage === "records" &&
          (records.length === 0 ? (
            <div className="border-y border-border py-8 text-sm text-muted-foreground">
              {tr(
                "No records are shared with this email yet. Ask your clinician to turn on portal access for your record, using this same email.",
              )}
            </div>
          ) : (
            records.map((r) => (
              <section key={r.id} className="mb-10">
                <h2 className="mb-1 text-lg font-semibold">{r.name}</h2>
                <p className="mb-5 text-xs text-muted-foreground">
                  {r.visits.length} reviewed visits · read-only
                </p>
                {r.visits.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{tr("No visits recorded yet.")}</p>
                ) : (
                  <div className="space-y-3">
                    {r.visits.map((v) => (
                      <details key={v.id} className="border-b border-border pb-3">
                        <summary className="cursor-pointer text-sm font-medium">
                          {new Date(v.created_at).toLocaleString("en-GH", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </summary>
                        <div className="mt-4 space-y-4">
                          <div>
                            <h3 className="mb-2 text-xs font-semibold text-primary">
                              {tr("What you told us")}
                            </h3>
                            <p className="whitespace-pre-wrap break-words text-sm">{v.statements}</p>
                          </div>
                          <div>
                            <h3 className="mb-2 text-xs font-semibold text-primary">
                              {tr("Clinician's note")}
                            </h3>
                            <p className="whitespace-pre-wrap break-words text-sm">{v.note}</p>
                          </div>
                        </div>
                      </details>
                    ))}
                  </div>
                )}
              </section>
            ))
          ))}
      </div>
      <AppBottomNav />
    </main>
  );
}

function CodeField({
  code,
  setCode,
  busy,
}: {
  code: string;
  setCode: (v: string) => void;
  busy: boolean;
}) {
  const { tr } = useT();
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="portal-code">{tr("6-digit code")}</Label>
        <Input
          id="portal-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="h-12 text-center font-mono text-xl tracking-[0.5em]"
        />
      </div>
      <Button disabled={busy || code.length !== 6} className="h-11 w-full">
        {busy && <LoaderCircle className="animate-spin" />}Verify and open records
      </Button>
    </>
  );
}
