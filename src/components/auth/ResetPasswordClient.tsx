"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ClientOnly } from "@/components/providers/ClientOnly";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";

export function ResetPasswordClient() {
  return (
    <ClientOnly>
      <ResetPasswordContent />
    </ClientOnly>
  );
}

function ResetPasswordContent() {
  const { tr } = useT();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const recovery =
      new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery" ||
      sessionStorage.getItem("kasadoc-recovery") === "true";
    void supabase.auth.getUser().then(({ data }) => setReady(recovery && !!data.user));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(err.message);
    } else {
      sessionStorage.removeItem("kasadoc-recovery");
      setDone(true);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5">
      <div className="w-full max-w-sm">
        <h1 className="mb-6 text-2xl font-semibold">{tr("Reset password")}</h1>
        {done ? (
          <>
            <p role="status" className="mb-5 text-success-strong">
              {tr("Your password has been updated.")}
            </p>
            <Link href="/account" className="text-primary">
              {tr("Continue to your account")}
            </Link>
          </>
        ) : !ready ? (
          <>
            <p className="mb-5 text-muted-foreground">
              {tr("Open a valid password reset link from your email.")}
            </p>
            <Link href="/auth" className="text-primary">
              {tr("Back to sign in")}
            </Link>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <Label htmlFor="new-password">{tr("New password")}</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Label htmlFor="confirm-password">{tr("Confirm password")}</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            {error && (
              <p role="alert" className="text-danger-strong">
                {tr(error)}
              </p>
            )}
            <Button disabled={busy} className="w-full">
              {tr("Update password")}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
