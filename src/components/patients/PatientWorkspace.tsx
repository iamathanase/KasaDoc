"use client";

import Link from "next/link";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FileText,
  Loader2,
  LoaderCircle,
  Mail,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AppBottomNav } from "@/components/layout/AppBottomNav";
import { AppTopNav } from "@/components/layout/AppTopNav";
import { FloatingDock } from "@/components/consultation/FloatingDock";
import { VisitRecorder } from "./VisitRecorder";
import { EmailRecordDialog } from "./EmailRecordDialog";
import {
  StructuredNote,
  emptySoap,
  emptyVitals,
  type Diagnosis,
  type Vitals,
} from "./StructuredNote";
import { PrescribePanel } from "./PrescribePanel";
import { QueueButton } from "./QueueButton";
import { useT } from "@/lib/i18n";
import {
  draftClinicalNote,
  prepareTransfer,
  saveVisit,
  updatePatient,
  type PatientDetail,
} from "@/lib/api/clinical";
import {
  aiDraftSchema,
  composeNote,
  patientSchema,
  visitSchema,
  type SoapDraft,
} from "@/lib/clinical/schemas";
import { historyOptions, patientOptions } from "@/lib/api/queries";
import { downloadText } from "@/lib/download";

const SYNTHETIC_TEMPLATES = [
  {
    label: "Malaria (synthetic)",
    text: "High fever for 2 days with chills and headache at night. Appetite is poor, vomited once this morning. Temp 38.9 °C, HR 112, malaria RDT positive for P. falciparum.",
  },
  {
    label: "Hypertension review (synthetic)",
    text: "Patient came for BP check. Sometimes forgets evening tablets. No chest pain or headache. BP 152/94 mmHg, HR 78/min, SpO2 98%.",
  },
  {
    label: "Pediatric fever (synthetic)",
    text: "Guardian reports cough and runny nose for 3 days, mild fever yesterday. Drinking fluids well. Temp 37.9 °C, RR 24/min, chest clear.",
  },
] as const;

export function PatientWorkspace({ patientId }: { patientId: string }) {
  const { data: patient, isLoading: patientLoading, error: patientError } = useQuery(
    patientOptions(patientId),
  );
  const [page, setPage] = useState(0);

  if (patientLoading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background">
        <LoaderCircle className="size-6 animate-spin text-primary" />
      </main>
    );
  }

  if (patientError || !patient) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-5">
        <div className="max-w-sm text-center">
          <p role="alert" className="mb-4 text-sm text-danger-strong">
            {patientError instanceof Error
              ? patientError.message
              : "This patient is unavailable to your account."}
          </p>
          <Button asChild variant="outline">
            <Link href="/patients">Back to patients</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <PatientWorkspaceContent
      key={patient.id}
      patient={patient}
      patientId={patientId}
      page={page}
      setPage={setPage}
    />
  );
}

function PatientWorkspaceContent({
  patient,
  patientId,
  page,
  setPage,
}: {
  patient: PatientDetail;
  patientId: string;
  page: number;
  setPage: (p: number) => void;
}) {
  const [pending, startTransition] = useTransition();
  const { data: history = { visits: [], count: 0 } } = useQuery(historyOptions(patientId, page));
  const queryClient = useQueryClient();
  const { t, tr } = useT();

  const [statements, setStatements] = useState("");
  const [soap, setSoap] = useState<SoapDraft>(emptySoap);
  const [vitals, setVitals] = useState<Vitals>(emptyVitals);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [rx, setRx] = useState<string[]>([]);
  const [autoDraft, setAutoDraft] = useState(true);
  const note = Object.values(soap).some((v) => v.trim()) ? composeNote(soap) : "";
  const [reviewed, setReviewed] = useState(false);
  const [synthetic, setSynthetic] = useState(false);
  const [aiAssisted, setAiAssisted] = useState(false);
  const [busy, setBusy] = useState<"ai" | "save" | "profile" | "export" | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [aiContext, setAiContext] = useState("");
  const [name, setName] = useState(patient.name);
  const [email, setEmail] = useState(patient.email);
  const [consent, setConsent] = useState(patient.transfer_consent);
  const [transfer, setTransfer] = useState<{ text: string; fhir: string } | null>(null);
  const [portal, setPortal] = useState(patient.portal_access);

  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (!statements && !note) return;
      e.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [statements, note]);

  const report = (e: unknown, fallback: string) =>
    setError(e instanceof Error ? e.message : fallback);

  const draft = async (text = statements) => {
    if (busy) return;
    const parsed = aiDraftSchema.safeParse({
      patientId,
      statements: text,
      syntheticOnly: synthetic,
    });
    if (!parsed.success) {
      setError(
        "Add patient statements and confirm that all submitted text and history is synthetic.",
      );
      return;
    }
    setBusy("ai");
    setError("");
    setStatus("");
    try {
      const result = await draftClinicalNote(parsed.data);
      setSoap(result.soap);
      setVitals(
        (v) =>
          Object.fromEntries(
            Object.entries(v).map(([k, old]) => [k, old || result.vitals[k] || ""]),
          ) as Vitals,
      );
      setDiagnoses(result.diagnoses);
      setAiAssisted(true);
      setReviewed(false);
      setAiContext(
        `AI used ${result.historyUsed} of ${result.historyTotal} previous visits (latest 20 maximum).`,
      );
      setStatus("AI draft ready for your review.");
    } catch (e) {
      report(e, "AI drafting failed. Your statements are unchanged.");
    } finally {
      setBusy(null);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = visitSchema.safeParse({
      patientId,
      statements,
      note,
      aiAssisted,
      reviewed,
      vitals,
      diagnoses,
      prescriptions: rx,
    });
    if (!parsed.success) {
      setError("Add patient statements, a note, and confirm your review before saving.");
      return;
    }
    setBusy("save");
    setError("");
    setStatus("");
    try {
      await saveVisit(parsed.data);
      await queryClient.invalidateQueries({ queryKey: ["private-history", patientId] });
      setPage(0);
      setStatements("");
      setSoap(emptySoap);
      setVitals(emptyVitals);
      setDiagnoses([]);
      setRx([]);
      await queryClient.invalidateQueries({ queryKey: ["queue"] });
      setReviewed(false);
      setAiAssisted(false);
      setAiContext("");
      setSynthetic(false);
      setTransfer(null);
      setStatus("Visit saved to this patient’s private history.");
    } catch (e) {
      report(e, "The visit could not be saved.");
    } finally {
      setBusy(null);
    }
  };

  const saveDetails = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = patientSchema.safeParse({
      name,
      email,
      transferConsent: consent,
      portalAccess: portal,
    });
    if (!parsed.success) {
      setError("Enter a name and a valid contact email, or leave email empty.");
      return;
    }
    setBusy("profile");
    setError("");
    try {
      await updatePatient(patientId, parsed.data);
      setTransfer(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["private-patient", patientId] }),
        queryClient.invalidateQueries({ queryKey: ["private-patients"] }),
      ]);
      setStatus("Patient details saved.");
    } catch (e) {
      report(e, "Patient details could not be saved.");
    } finally {
      setBusy(null);
    }
  };

  const prepare = async () => {
    if (busy) return;
    setBusy("export");
    setError("");
    setTransfer(null);
    try {
      const result = await prepareTransfer(patientId);
      setTransfer({ text: result.text, fhir: result.fhir });
      setStatus(
        tr(
          "Complete transfer record ready: {count} visits. Downloading creates a private copy on this device.",
          { count: result.count },
        ),
      );
    } catch (e) {
      report(e, "The record could not be prepared.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="min-h-dvh bg-background pb-36 md:pb-24">
      <AppTopNav
        rightSlot={<QueueButton patientId={patientId} />}
      />
      <div className="mx-auto max-w-6xl px-5 py-7 sm:px-8">
        <p className="mb-6 border-l-2 border-warning bg-warning/10 px-4 py-3 text-sm text-warning-strong">
          {tr(
            "Ghana pilot · Test patient data only until your clinic’s privacy approvals are complete. AI drafts are not medical advice.",
          )}
        </p>
        <div className="mb-8 flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-primary">
            <UserRound />
          </span>
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-semibold">{patient.name}</h1>
            <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5" />
              {tr("Private record · {count} saved visits", { count: history.count })}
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
        {status && (
          <p role="status" className="mb-5 flex items-start gap-2 text-sm text-success-strong">
            <Check className="mt-0.5 size-4 shrink-0" />
            {tr(status)}
          </p>
        )}
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,1fr)]">
          <section className="min-w-0">
            <div className="mb-5 flex items-center gap-2">
              <FileText className="size-4 text-primary" />
              <h2 className="font-semibold">{tr("New visit")}</h2>
            </div>
            <form onSubmit={save} className="space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="statements">{tr("Patient statements")}</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {SYNTHETIC_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        disabled={busy !== null}
                        onClick={() => {
                          setStatements(tpl.text);
                          setSynthetic(true);
                          setReviewed(false);
                        }}
                        className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
                      >
                        + {tr(tpl.label)}
                      </button>
                    ))}
                  </div>
                </div>
                <Textarea
                  id="statements"
                  placeholder={tr("Patient's own words and observations from this visit…")}
                  value={statements}
                  maxLength={20000}
                  required
                  disabled={busy !== null}
                  onChange={(e) => {
                    setStatements(e.target.value);
                    setReviewed(false);
                  }}
                  className="min-h-40 bg-card"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <VisitRecorder
                    patientId={patientId}
                    synthetic={synthetic}
                    disabled={busy !== null}
                    onError={setError}
                    onText={(text) => {
                      setError("");
                      const next = (statements ? `${statements}\n${text}` : text).slice(0, 20000);
                      setStatements(next);
                      setReviewed(false);
                      setStatus(
                        autoDraft
                          ? tr("Recording transcribed. Kasa AI is drafting the note…")
                          : tr("Recording transcribed. Check the text, then draft with Kasa AI."),
                      );
                      if (autoDraft) void draft(next);
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    {statements.length.toLocaleString()} / 20,000
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">{t("rec.hint")}</p>
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox
                    checked={autoDraft}
                    onCheckedChange={(v) => setAutoDraft(v === true)}
                  />
                  {tr("Draft the note automatically after recording")}
                </label>
              </div>
              <div className="flex items-start gap-3">
                <Checkbox
                  id="synthetic-only"
                  disabled={busy !== null}
                  checked={synthetic}
                  onCheckedChange={(v) => setSynthetic(v === true)}
                />
                <Label
                  htmlFor="synthetic-only"
                  className="text-xs leading-5 text-muted-foreground"
                >
                  {tr(
                    "I confirm the current statements and all saved history are synthetic test data. AI processing uses metered credits; names and contact fields are not sent.",
                  )}
                </Label>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">
                    {aiAssisted ? tr("AI-assisted note · Review required") : tr("Clinical note")}
                  </h3>
                  {busy === "ai" && (
                    <span role="status" className="flex items-center gap-2 text-xs text-primary">
                      <Loader2 className="size-3 animate-spin" />
                      {tr("Preparing draft…")}
                    </span>
                  )}
                </div>
                <StructuredNote
                  soap={soap}
                  vitals={vitals}
                  diagnoses={diagnoses}
                  aiAssisted={aiAssisted}
                  disabled={busy !== null}
                  onSoap={(v) => {
                    setSoap(v);
                    setReviewed(false);
                  }}
                  onVitals={setVitals}
                  onDiagnoses={setDiagnoses}
                />
                {aiContext && <p className="text-xs text-muted-foreground">{aiContext}</p>}
              </div>
              <PrescribePanel
                key={`${patient.weight_kg}-${patient.allergy_classes.join()}-${patient.current_med_ids.join()}`}
                patientId={patientId}
                patientName={patient.name}
                weightKg={patient.weight_kg === null ? null : Number(patient.weight_kg)}
                allergyGroups={patient.allergy_classes}
                currentMedIds={patient.current_med_ids}
                selected={rx}
                onSelected={(ids) => {
                  setRx(ids);
                  setReviewed(false);
                }}
                disabled={busy !== null}
                onError={setError}
                onStatus={setStatus}
              />
              <div className="flex items-start gap-3">
                <Checkbox
                  id="note-reviewed"
                  disabled={busy !== null}
                  checked={reviewed}
                  onCheckedChange={(v) => setReviewed(v === true)}
                />
                <Label htmlFor="note-reviewed" className="text-sm leading-5">
                  {tr("I reviewed this note against the patient’s statements and previous visits.")}
                </Label>
              </div>
              <Button disabled={busy !== null || !reviewed || !statements.trim() || !note.trim()}>
                <Save />
                {busy === "save" ? tr("Saving…") : tr("Save reviewed visit")}
              </Button>
            </form>
          </section>
          <aside className="min-w-0 space-y-7">
            <details className="border-y border-border py-4">
              <summary className="cursor-pointer text-sm font-semibold">
                {tr("Patient details & permission")}
              </summary>
              <form onSubmit={saveDetails} className="mt-5 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="record-name">{tr("Name")}</Label>
                  <Input
                    id="record-name"
                    required
                    maxLength={120}
                    disabled={busy !== null}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="record-email">{tr("Patient email")}</Label>
                  <Input
                    id="record-email"
                    type="email"
                    maxLength={254}
                    disabled={busy !== null}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="record-consent"
                    checked={consent}
                    disabled={busy !== null}
                    onCheckedChange={(v) => setConsent(v === true)}
                  />
                  <Label htmlFor="record-consent" className="text-sm leading-5">
                    {tr("Patient agrees to receive or export their records for hospital transfer.")}
                  </Label>
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="record-portal"
                    checked={portal}
                    disabled={busy !== null || !email.trim()}
                    onCheckedChange={(v) => setPortal(v === true)}
                  />
                  <Label htmlFor="record-portal" className="text-sm leading-5">
                    Let the patient view this history in the patient portal (signs in with this
                    email plus a 6-digit code).
                  </Label>
                </div>
                <Button variant="outline" disabled={busy !== null}>
                  {tr("Save patient details")}
                </Button>
              </form>
            </details>
            <section>
              <h2 className="mb-4 text-sm font-semibold">{tr("Hospital transfer")}</h2>
              <p className="mb-4 break-all text-sm text-muted-foreground">
                {patient.email || "No patient email saved"}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={busy !== null || !patient.transfer_consent || history.count === 0}
                  onClick={prepare}
                >
                  <FileText />
                  {tr("Prepare record")}
                </Button>
                {transfer && patient.transfer_consent && (
                  <>
                    <Button onClick={() => downloadText(transfer.text)}>
                      <Download />
                      {tr("Download record")}
                    </Button>
                    {patient.email && (
                      <EmailRecordDialog
                        to={patient.email}
                        name={patient.name}
                        count={history.count}
                        onSent={setStatus}
                      />
                    )}
                    <Button asChild variant="outline">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(`Hello ${patient.name},\n\nYour KasaDoc visit record (${history.count} visits) is attached as a file for your next hospital. Please keep it private.\n\nKasaDoc`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        WhatsApp
                      </a>
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        downloadText(
                          transfer.fhir,
                          "kasadoc-fhir-bundle.json",
                          "application/fhir+json",
                        )
                      }
                    >
                      <Download />
                      {tr("Hospital system (FHIR)")}
                    </Button>
                  </>
                )}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {patient.transfer_consent
                  ? tr("Patient permission recorded. Keep downloaded records private.")
                  : tr("Save patient permission before preparing a transfer.")}
              </p>
              <p className="mt-4 flex items-start gap-2 text-xs text-warning-strong">
                <Mail className="mt-0.5 size-4 shrink-0" />
                {tr("Email delivery is not connected. No patient records will be sent by email yet.")}
              </p>
            </section>
            <section className="border-t border-border pt-6">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-sm font-semibold">{tr("Previous visits")}</h2>
                <span className="text-xs text-muted-foreground">{history.count} saved</span>
              </div>
              {history.visits.length === 0 ? (
                <p className="text-sm text-muted-foreground">{tr("No previous visits recorded.")}</p>
              ) : (
                <div className="space-y-3">
                  {history.visits.map((visit) => (
                    <details key={visit.id} className="border-b border-border pb-3">
                      <summary className="cursor-pointer text-sm font-medium">
                        {new Date(visit.created_at).toLocaleString("en-GH", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {visit.ai_assisted
                            ? tr("AI-assisted · reviewed")
                            : tr("Clinician note")}
                        </span>
                      </summary>
                      <div className="mt-4 space-y-4">
                        <div>
                          <h3 className="mb-2 text-xs font-semibold text-primary">
                            {tr("Patient statements")}
                          </h3>
                          <p className="whitespace-pre-wrap break-words text-sm">
                            {visit.statements}
                          </p>
                        </div>
                        <div>
                          <h3 className="mb-2 text-xs font-semibold text-primary">
                            {tr("Reviewed note")}
                          </h3>
                          <p className="whitespace-pre-wrap break-words text-sm">{visit.note}</p>
                        </div>
                      </div>
                    </details>
                  ))}
                </div>
              )}
              {history.count > 20 && (
                <div className="mt-4 flex items-center gap-3">
                  <Button
                    variant="outline"
                    size="icon"
                    title={tr("Newer visits")}
                    aria-label={tr("Newer visits")}
                    disabled={page === 0 || pending || busy !== null}
                    onClick={() => startTransition(() => setPage(page - 1))}
                  >
                    <ArrowLeft />
                  </Button>
                  <span className="text-xs">Page {page + 1}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    title={tr("Older visits")}
                    aria-label={tr("Older visits")}
                    disabled={(page + 1) * 20 >= history.count || pending || busy !== null}
                    onClick={() => startTransition(() => setPage(page + 1))}
                  >
                    <ArrowRight />
                  </Button>
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
      <FloatingDock>
        <div className="flex items-center gap-2.5 pr-2">
          <Button
            size="touch"
            className="size-10 rounded-full bg-accent text-accent-foreground hover:bg-accent/90 [&_svg]:size-4"
            aria-label={tr("Draft with Kasa AI")}
            title={tr("Draft with Kasa AI")}
            disabled={busy !== null || !statements.trim() || !synthetic}
            onClick={() => void draft()}
          >
            {busy === "ai" ? <Loader2 className="animate-spin" /> : <Sparkles />}
          </Button>
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-semibold">Kasa AI</p>
            <p className="text-[11px] text-dock-foreground/65">
              {busy === "ai" ? tr("Preparing draft…") : tr("Draft this visit")}
            </p>
          </div>
        </div>
      </FloatingDock>
      <AppBottomNav />
    </main>
  );
}
