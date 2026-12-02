"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LoaderCircle, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { AppBottomNav } from "@/components/layout/AppBottomNav";
import { AppTopNav } from "@/components/layout/AppTopNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/lib/i18n";
import { saveProfile, type ProfileData } from "@/lib/api/profile";
import { profileOptions } from "@/lib/api/queries";
import { supabase } from "@/lib/supabase/client";

export function AccountClient() {
  const { tr } = useT();
  const { data, isLoading, error: loadError } = useQuery(profileOptions());

  if (isLoading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background">
        <LoaderCircle className="size-6 animate-spin text-primary" />
      </main>
    );
  }

  if (loadError || !data) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-5">
        <div className="max-w-sm text-center">
          <p role="alert" className="mb-4 text-sm text-danger-strong">
            {loadError instanceof Error
              ? loadError.message
              : tr("Your profile could not be loaded.")}
          </p>
          <Button asChild variant="outline">
            <Link href="/auth">{tr("Back to sign in")}</Link>
          </Button>
        </div>
      </main>
    );
  }

  return <AccountContent key={data.displayName} data={data} />;
}

function AccountContent({ data }: { data: ProfileData }) {
  const { tr } = useT();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [name, setName] = useState(data.displayName);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await saveProfile(name);
      await queryClient.invalidateQueries({ queryKey: ["clinician-profile"] });
      setMessage("Profile saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Could not save your profile."));
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    setError("");
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error: err } = await supabase.auth.signOut();
      if (err) throw err;
      router.replace("/auth");
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Could not sign out."));
      setBusy(false);
    }
  };

  return (
    <main className="min-h-dvh bg-background pb-24 md:pb-12">
      <AppTopNav />
      <div className="mx-auto max-w-xl px-5 py-8">
        <Link href="/" className="mb-10 flex items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeft className="size-4" />
          {tr("Consultation workspace")}
        </Link>
        <div className="mb-8 flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-full bg-accent text-primary">
            <UserRound />
          </span>
          <div>
            <h1 className="text-2xl font-semibold">{tr("Your account")}</h1>
            <p className="text-sm text-muted-foreground">{data.email}</p>
          </div>
        </div>
        <section className="border-y border-border py-7">
          <h2 className="mb-5 text-sm font-semibold">{tr("Clinician profile")}</h2>
          <form onSubmit={save} className="space-y-4">
            <Label htmlFor="display-name">{tr("Display name")}</Label>
            <Input
              id="display-name"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11"
            />
            <p className="text-xs text-muted-foreground">
              {tr("A display name is not verification of clinical qualifications.")}
            </p>
            {message && (
              <p role="status" className="text-sm text-success-strong">
                {tr(message)}
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-danger-strong">
                {tr(error)}
              </p>
            )}
            <Button disabled={busy}>{tr("Save profile")}</Button>
          </form>
        </section>
        <p className="my-6 flex items-start gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {tr(
            "Private patients and visit history are saved separately from the offline demo. Use test data until your clinic’s Ghana privacy approvals are complete.",
          )}
        </p>
        <Button asChild className="mb-6">
          <Link href="/patients">{tr("Open private patients")}</Link>
        </Button>
        <br />
        <Button variant="outline" disabled={busy} onClick={signOut}>
          <LogOut />
          {tr("Sign out")}
        </Button>
      </div>
      <AppBottomNav />
    </main>
  );
}
