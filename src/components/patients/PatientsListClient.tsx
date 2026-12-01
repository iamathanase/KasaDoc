"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  LoaderCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserRound,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppBottomNav } from "@/components/layout/AppBottomNav";
import { AppTopNav } from "@/components/layout/AppTopNav";
import { QueuePanel } from "@/components/patients/QueuePanel";
import { createPatient, seedDemoData } from "@/lib/api/clinical";
import { patientsOptions } from "@/lib/api/queries";
import { patientSchema } from "@/lib/clinical/schemas";
import { LanguageSwitcher, useT } from "@/lib/i18n";

export function PatientsListClient() {
  const { tr } = useT();
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pending, startTransition] = useTransition();
  const { data, isLoading, error: loadError } = useQuery(patientsOptions(filter, page));
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [seeding, setSeeding] = useState(false);

  const loadDemo = async () => {
    setSeeding(true);
    try {
      await seedDemoData();
      await queryClient.invalidateQueries();
    } finally {
      setSeeding(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const parsed = patientSchema.safeParse({
      name,
      email,
      transferConsent: consent,
      portalAccess: false,
    });
    if (!parsed.success) {
      setError("Enter a patient name and a valid email, or leave email empty.");
      return;
    }
    setBusy(true);
    try {
      const result = await createPatient(parsed.data);
      await queryClient.invalidateQueries({ queryKey: ["private-patients"] });
      setOpen(false);
      router.push(`/patients/${result.id}`);
    } catch {
      setError("The patient could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-dvh bg-background pb-24 md:pb-10">
      <AppTopNav />
      <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
        <p className="mb-7 border-l-2 border-warning bg-warning/10 px-4 py-3 text-sm text-warning-strong">
          {tr(
            "Ghana pilot · Use test patient information until your clinic’s privacy and AI-processing approvals are complete.",
          )}
        </p>
        <QueuePanel />
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-1 flex items-center gap-2 text-xs font-medium text-primary">
              <ShieldCheck className="size-4" />
              {tr("Private to your account")}
            </p>
            <h1 className="text-3xl font-semibold">{tr("Patients")}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={seeding} onClick={loadDemo}>
              <Sparkles />
              {seeding ? tr("Loading…") : tr("Load demo patients")}
            </Button>
            <Button
              onClick={() => {
                setName("");
                setEmail("");
                setConsent(false);
                setError("");
                setOpen(true);
              }}
            >
              <Plus />
              {tr("New patient")}
            </Button>
          </div>
        </div>
        <form
          className="mb-5 flex max-w-lg gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(() => {
              setFilter(search.trim());
              setPage(0);
            });
          }}
        >
          <Input
            aria-label={tr("Search patients")}
            placeholder={tr("Search patients by name")}
            maxLength={120}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11"
          />
          <Button
            variant="outline"
            size="icon"
            aria-label={tr("Search")}
            title={tr("Search")}
            disabled={pending}
          >
            <Search />
          </Button>
        </form>
        <div className="border-y border-border bg-card" aria-busy={pending || isLoading}>
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <LoaderCircle className="size-6 animate-spin text-primary" />
            </div>
          ) : loadError || !data ? (
            <div className="py-12 text-center text-sm text-danger-strong">
              {loadError instanceof Error
                ? loadError.message
                : tr("Patient records could not be loaded.")}
            </div>
          ) : data.patients.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-center">
              <Users className="mb-4 size-9 text-primary" />
              <h2 className="font-semibold">
                {filter ? tr("No matching patients") : tr("No patients yet")}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {filter ? tr("Try a different name.") : tr("Your private patient directory is empty.")}
              </p>
            </div>
          ) : (
            data.patients.map((patient) => (
              <Link
                key={patient.id}
                href={`/patients/${patient.id}`}
                className="flex items-center gap-4 border-b border-border px-4 py-5 last:border-0 hover:bg-accent/40"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-primary">
                  <UserRound className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="break-words text-sm font-semibold">{patient.name}</h2>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    {patient.email || "No contact email"}
                  </p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            ))
          )}
        </div>
        {data && (
          <div className="mt-5 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {data.count} patient{data.count === 1 ? "" : "s"}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                disabled={page === 0 || pending}
                title={tr("Previous patients")}
                aria-label={tr("Previous patients")}
                onClick={() => startTransition(() => setPage(page - 1))}
              >
                <ArrowLeft />
              </Button>
              <span className="text-xs">{page + 1}</span>
              <Button
                variant="outline"
                size="icon"
                disabled={(page + 1) * 20 >= data.count || pending}
                title={tr("Next patients")}
                aria-label={tr("Next patients")}
                onClick={() => startTransition(() => setPage(page + 1))}
              >
                <ArrowRight />
              </Button>
            </div>
          </div>
        )}
      </div>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
      >
        <DialogContent>
          <DialogTitle>{tr("New patient")}</DialogTitle>
          <DialogDescription>{tr("Private record · Ghana pilot")}</DialogDescription>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="patient-name">{tr("Patient name")}</Label>
              <Input
                id="patient-name"
                required
                maxLength={120}
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="patient-email">{tr("Patient email (optional)")}</Label>
              <Input
                id="patient-email"
                type="email"
                maxLength={254}
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="flex items-start gap-3">
              <Checkbox
                id="transfer-consent"
                checked={consent}
                onCheckedChange={(v) => setConsent(v === true)}
              />
              <Label htmlFor="transfer-consent" className="text-sm leading-5">
                {tr(
                  "Patient agrees to receive or export their records for transfer to another hospital.",
                )}
              </Label>
            </div>
            {error && (
              <p role="alert" className="text-sm text-danger-strong">
                {tr(error)}
              </p>
            )}
            <Button disabled={busy} className="w-full">
              {busy ? tr("Saving…") : tr("Create patient")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <AppBottomNav />
    </main>
  );
}
