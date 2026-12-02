"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  LoaderCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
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
import { checkInPatient, createPatient, seedDemoData } from "@/lib/api/clinical";
import { patientsOptions, queueOptions } from "@/lib/api/queries";
import { patientSchema } from "@/lib/clinical/schemas";
import { useT } from "@/lib/i18n";

export function PatientsListClient() {
  const { tr } = useT();
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pending, startTransition] = useTransition();
  const { data, isLoading, error: loadError } = useQuery(patientsOptions(filter, page));
  const { data: queue = [] } = useQuery(queueOptions());
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(true);
  const [queueNow, setQueueNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [queueBusyId, setQueueBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const activeQueuePatientIds = new Set(
    queue.filter((q) => q.status !== "done").map((q) => q.patientId),
  );

  const loadDemo = async () => {
    setSeeding(true);
    try {
      await seedDemoData();
      await queryClient.invalidateQueries();
    } finally {
      setSeeding(false);
    }
  };

  const quickQueue = async (patientId: string) => {
    setQueueBusyId(patientId);
    try {
      await checkInPatient(patientId, "");
      await queryClient.invalidateQueries({ queryKey: ["queue"] });
    } catch {
      /* Already queued or unavailable */
    } finally {
      setQueueBusyId(null);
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
      if (queueNow) {
        await checkInPatient(result.id, reason.trim()).catch(() => {});
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["private-patients"] }),
        queryClient.invalidateQueries({ queryKey: ["queue"] }),
      ]);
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
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-primary">
              <ShieldCheck className="size-4" />
              {tr("Hospital Staff & Doctor Dashboard · Synthetic pilot")}
            </p>
            <h1 className="text-2xl font-semibold sm:text-3xl">{tr("Queue & Patient Admissions")}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={seeding} onClick={loadDemo}>
              <Sparkles />
              {seeding ? tr("Loading…") : tr("Load sample patients")}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setName("");
                setReason("");
                setEmail("");
                setConsent(true);
                setQueueNow(true);
                setError("");
                setOpen(true);
              }}
            >
              <Plus />
              {tr("Admit / Add Patient")}
            </Button>
          </div>
        </div>

        <QueuePanel />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{tr("Patient Directory")}</h2>
          <form
            className="flex w-full max-w-sm gap-2"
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
              className="h-10"
            />
            <Button
              variant="outline"
              size="icon"
              className="size-10 shrink-0"
              aria-label={tr("Search")}
              title={tr("Search")}
              disabled={pending}
            >
              <Search className="size-4" />
            </Button>
          </form>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-card" aria-busy={pending || isLoading}>
          {isLoading ? (
            <div className="flex items-center justify-center py-14">
              <LoaderCircle className="size-6 animate-spin text-primary" />
            </div>
          ) : loadError || !data ? (
            <div className="py-12 text-center text-sm text-danger-strong">
              {loadError instanceof Error
                ? loadError.message
                : tr("Patient records could not be loaded.")}
            </div>
          ) : data.patients.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-14 text-center">
              <Users className="mb-3 size-9 text-primary" />
              <h3 className="font-semibold">
                {filter ? tr("No matching patients") : tr("No patients registered yet")}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {filter
                  ? tr("Try a different name.")
                  : tr("Click 'Admit / Add Patient' to register and queue a patient.")}
              </p>
            </div>
          ) : (
            data.patients.map((patient) => {
              const queued = activeQueuePatientIds.has(patient.id);
              return (
                <div
                  key={patient.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 last:border-0 hover:bg-accent/30"
                >
                  <Link href={`/patients/${patient.id}`} className="flex min-w-0 flex-1 items-center gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-primary">
                      <UserRound className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-semibold">{patient.name}</h3>
                      <p className="truncate text-xs text-muted-foreground">
                        {patient.email || tr("Walk-in / Hospital chart")}
                      </p>
                    </div>
                  </Link>
                  <div className="flex items-center gap-2">
                    {queued ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary">
                        <Clock className="size-3" />
                        {tr("Queued")}
                      </span>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={queueBusyId === patient.id}
                        onClick={() => void quickQueue(patient.id)}
                      >
                        <Plus />
                        {tr("Queue")}
                      </Button>
                    )}
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/patients/${patient.id}`}>
                        {tr("Open")}
                        <ArrowRight />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {data && (
          <div className="mt-4 flex items-center justify-between">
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
          <DialogTitle>{tr("Admit / Add Patient")}</DialogTitle>
          <DialogDescription>
            {tr("Register a patient in the hospital directory (synthetic pilot data).")}
          </DialogDescription>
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
              <Label htmlFor="patient-reason">{tr("Chief complaint / Ward note (optional)")}</Label>
              <Input
                id="patient-reason"
                maxLength={200}
                placeholder={tr("e.g. Fever & chills, BP check, triage")}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="patient-email">{tr("Hospital contact / referral email (optional)")}</Label>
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
                id="queue-now"
                checked={queueNow}
                onCheckedChange={(v) => setQueueNow(v === true)}
              />
              <Label htmlFor="queue-now" className="text-sm leading-5">
                {tr("Add to today's queue immediately")}
              </Label>
            </div>
            <div className="flex items-start gap-3">
              <Checkbox
                id="transfer-consent"
                checked={consent}
                onCheckedChange={(v) => setConsent(v === true)}
              />
              <Label htmlFor="transfer-consent" className="text-sm leading-5">
                {tr("Allow hospital transfer / FHIR record export")}
              </Label>
            </div>
            {error && (
              <p role="alert" className="text-sm text-danger-strong">
                {tr(error)}
              </p>
            )}
            <Button disabled={busy} className="w-full">
              {busy ? tr("Saving…") : tr("Register & Open Chart")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <AppBottomNav />
    </main>
  );
}
