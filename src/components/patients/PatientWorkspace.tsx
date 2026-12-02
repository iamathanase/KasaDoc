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
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppBottomNav } from "@/components/layout/AppBottomNav";
import { AppTopNav } from "@/components/layout/AppTopNav";
import { ConversationChat } from "./ConversationChat";
import { KasaAiVisitDock } from "./KasaAiVisitDock";
import { useVisitRecorder } from "@/hooks/useVisitRecorder";
import {
  StructuredNote,
  emptySoap,
  emptyVitals,
  type Diagnosis,
  type Vitals,
} from "./StructuredNote";
import { PrescribePanel } from "./PrescribePanel";
import { QueueButton } from "./QueueButton";
import { LANGUAGES, useT, type Lang } from "@/lib/i18n";
import { type DialogueSpeaker } from "@/lib/clinical/dialogue";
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

const CLINICAL_TEMPLATES = [
  {
    label: "Malaria consult",
    text:
      "Doctor/Nurse: Hello, what brings you to the clinic today?\n" +
      "Patient: I have had a high fever with chills and headache at night for 2 days.\n" +
      "Doctor/Nurse: Any nausea, vomiting, or known allergies?\n" +
      "Patient: Poor appetite and I vomited once this morning. Temp 38.9 °C, HR 112, malaria RDT positive for P. falciparum.",
  },
  {
    label: "Hypertension review",
    text:
      "Doctor/Nurse: Good morning, how have your blood pressure readings and medicines been?\n" +
      "Patient: I came for a BP check. Sometimes I forget my evening tablets.\n" +
      "Doctor/Nurse: Any chest pain, blurred vision, or severe headache?\n" +
      "Patient: No chest pain or headache. BP 152/94 mmHg, HR 78/min, SpO2 98%.",
  },
  {
    label: "Pediatric fever",
    text:
      "Doctor/Nurse: What symptoms have you noticed in the child?\n" +
      "Patient: Cough and runny nose for 3 days, with a mild fever yesterday.\n" +
      "Doctor/Nurse: Is the child eating and drinking fluids normally?\n" +
      "Patient: Drinking fluids well. Temp 37.9 °C, RR 24/min, chest clear.",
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

  const draft = async (text = statements, confirmedConsent = synthetic) => {
    if (busy) return;
    const parsed = aiDraftSchema.safeParse({
      patientId,
      statements: text,
      syntheticOnly: confirmedConsent,
    });
    if (!parsed.success) {
      setError("Record or add conversation statements and confirm patient consent first.");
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
      portalAccess: false,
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

  const recorder = useVisitRecorder({
    patientId,
    onText: (text) => {
      setError("");
      const next = (statements ? `${statements}\n${text}` : text).slice(0, 20000);
      setStatements(next);
      setReviewed(false);
      setStatus(
        autoDraft
          ? tr("Conversation translated to English. Kasa AI is drafting the note…")
          : tr("Conversation translated to English. Tap Draft in Kasa AI when ready."),
      );
      if (autoDraft) void draft(next);
    },
    onError: setError,
  });

  return (
    <main className="min-h-dvh bg-background pb-36 md:pb-24">
      <AppTopNav
        rightSlot={<QueueButton patientId={patientId} />}
      />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-primary">
              <UserRound className="size-5" />
            </span>
            <div className="min-w-0">
              <h1 className="break-words text-2xl font-semibold">{patient.name}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5 text-primary" />
                <span>{tr("Hospital Chart · {count} saved visits", { count: history.count })}</span>
              </p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/patients">
              <ArrowLeft />
              {tr("Back to Queue")}
            </Link>
          </Button>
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
              <div className="space-y-3 rounded-2xl border border-border bg-card/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="statements" className="text-sm font-semibold">
                    {tr("Consultation capture (English output)")}
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {CLINICAL_TEMPLATES.map((tpl) => (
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
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/60 px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-muted-foreground">
                      {t("rec.language")}
                      <select
                        value={recorder.spoken}
                        disabled={recorder.state !== "idle"}
                        onChange={(e) => recorder.setSpoken(e.target.value as Lang)}
                        className="h-8 rounded-md border border-input bg-card px-2 text-xs text-foreground"
                      >
                        {LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-1.5 text-muted-foreground">
                      {tr("Speaker")}
                      <select
                        value={recorder.speakerHint}
                        disabled={recorder.state !== "idle"}
                        onChange={(e) =>
                          recorder.setSpeakerHint(e.target.value as "auto" | DialogueSpeaker)
                        }
                        className="h-8 rounded-md border border-input bg-card px-2 text-xs text-foreground"
                      >
                        <option value="auto">{tr("Auto (AI detects)")}</option>
                        <option value="clinician">{tr("Doctor / Nurse")}</option>
                        <option value="patient">{tr("Patient")}</option>
                      </select>
                    </label>
                  </div>
                  <span
                    className={
                      synthetic
                        ? "font-medium text-success-strong"
                        : "text-muted-foreground"
                    }
                  >
                    {synthetic
                      ? tr("Consent signed · Use Kasa AI below")
                      : tr("Tap Kasa AI below → Patient holds to agree & record")}
                  </span>
                </div>
                {recorder.state === "recording" && recorder.livePreview && (
                  <p className="rounded-xl bg-secondary/70 px-3 py-2 text-xs text-foreground">
                    <span className="font-medium text-muted-foreground">{tr("Live dictation…")} </span>
                    {recorder.livePreview}
                  </p>
                )}
                {recorder.fallbackNotice && recorder.state === "idle" && (
                  <p className="text-xs text-muted-foreground">{recorder.fallbackNotice}</p>
                )}
                <ConversationChat
                  value={statements}
                  disabled={busy !== null}
                  onChange={(nextValue) => {
                    setStatements(nextValue);
                    setReviewed(false);
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <label className="flex items-center gap-2 text-foreground">
                    <Checkbox
                      checked={autoDraft}
                      onCheckedChange={(v) => setAutoDraft(v === true)}
                    />
                    {tr("Auto-draft SOAP, vitals & diagnosis codes after recording")}
                  </label>
                  <span>{statements.length.toLocaleString()} / 20,000</span>
                </div>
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
                    {tr("Allow exporting records for hospital transfer (FHIR / summary).")}
                  </Label>
                </div>
                <Button variant="outline" disabled={busy !== null}>
                  {tr("Save patient details")}
                </Button>
              </form>
            </details>
            <section>
              <h2 className="mb-3 text-sm font-semibold">{tr("Hospital transfer")}</h2>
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
              <p className="mt-2.5 text-xs text-muted-foreground">
                {patient.transfer_consent
                  ? tr("Transfer export ready once at least one visit is saved.")
                  : tr("Enable transfer permission under Patient details above to export.")}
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
                        <ConversationChat value={visit.statements} readOnly />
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
      <KasaAiVisitDock
        patientFirstName={patient.name.split(" ")[0] ?? ""}
        consented={synthetic}
        onConsent={() => setSynthetic(true)}
        recorderState={recorder.state}
        seconds={recorder.seconds}
        hasStatements={Boolean(statements.trim())}
        drafting={busy === "ai"}
        disabled={busy !== null}
        onStartRecording={() => void recorder.startRecording()}
        onStopRecording={recorder.stopRecording}
        onDraft={() => void draft()}
      />
      <AppBottomNav />
    </main>
  );
}
