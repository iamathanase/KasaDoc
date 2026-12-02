"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertOctagon,
  ArrowRight,
  BookOpen,
  Check,
  ClipboardList,
  ExternalLink,
  FileText,
  FlaskConical,
  History,
  Languages,
  Link2,
  Loader2,
  Pill,
  Plus,
  ScanLine,
  Search,
  WifiOff,
} from "lucide-react";
import { DiseaseIntelPanel } from "@/components/clinical/DiseaseIntelPanel";
import { DrugIntelButton, DrugIntelDialog } from "@/components/clinical/DrugIntelDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchClinicalEvidence, translateInstruction } from "@/lib/api/clinical-intel";
import { checkConflicts, doseLabel } from "@/lib/clinical/conflicts";
import { allMeds, useKasa, type AuditEntry } from "@/lib/consultation/store";
import type { MedSuggestion } from "@/lib/consultation/types";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Tab = "meds" | "orders" | "evidence" | "audit";

function MedCard({
  med,
  online,
  onTrace,
}: {
  med: MedSuggestion;
  online: boolean;
  onTrace: (id: string) => void;
}) {
  const { tr } = useT();
  const { patient, record, state, dispatch } = useKasa();
  const selected = record.selectedMeds.includes(med.id);
  const co = allMeds(state.activeId).filter((m) => record.selectedMeds.includes(m.id));
  const conflict = selected ? null : checkConflicts(med, patient, co);
  const locked = record.phase !== "draft";
  const alt = med.alternative;
  const altSelected = alt ? record.selectedMeds.includes(alt.id) : false;

  return (
    <div className="space-y-2">
      <div
        className={cn(
          "rounded-lg border bg-card p-3.5 transition-colors",
          conflict ? "border-destructive/40" : selected ? "border-primary/40" : "border-border",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className={cn("font-semibold", conflict && "text-danger-strong line-through decoration-2")}>
              {med.drug}
            </div>
            <div className="text-xs text-muted-foreground">{tr(med.route)}</div>
          </div>
          <Button
            variant="ghost"
            disabled={locked || !!conflict}
            onClick={() => dispatch({ type: "TOGGLE_MED", med })}
            aria-label={tr(selected ? "Remove {drug}" : "Add {drug}", { drug: med.drug })}
            title={tr(selected ? "Remove {drug}" : "Add {drug}", { drug: med.drug })}
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-40",
              selected ? "bg-primary text-primary-foreground" : "bg-secondary",
            )}
          >
            {selected ? <Check className="size-4" /> : <Plus className="size-4" />}
          </Button>
        </div>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
          <div>
            <dt className="text-muted-foreground">{tr("Dose")}</dt>
            <dd className="font-medium tabular-nums">{doseLabel(med, patient.weightKg)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{tr("Frequency")}</dt>
            <dd className="font-medium">{tr(med.frequency)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{tr("Duration")}</dt>
            <dd className="font-medium tabular-nums">{tr(med.duration)}</dd>
          </div>
        </dl>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1">{med.rationale}</span>
          <div className="flex shrink-0 items-center gap-0.5">
            {online && <DrugIntelButton drug={med.drug} />}
            <Button
              variant="ghost"
              onClick={() => onTrace(med.sourceId)}
              title={tr("Show source in transcript")}
              className="inline-flex h-7 shrink-0 items-center gap-1 px-1.5 text-xs text-primary"
            >
              <Link2 className="size-3" /> {tr("Source")}
            </Button>
          </div>
        </div>
      </div>
      {conflict && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 text-danger-strong"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <AlertOctagon className="size-4" /> {tr("Blocked —")}{" "}
            {conflict.i18n ? tr(...conflict.i18n.title) : tr(conflict.title)}
          </div>
          <p className="mt-1 text-xs text-danger-strong">
            {conflict.i18n ? tr(...conflict.i18n.detail) : tr(conflict.detail)}
          </p>
          {alt && !altSelected && (
            <Button
              variant="ghost"
              disabled={locked}
              onClick={() => dispatch({ type: "TOGGLE_MED", med: alt })}
              className="mt-2.5 inline-flex h-auto min-h-9 items-center gap-1.5 whitespace-normal rounded-lg border border-destructive/20 bg-card px-3 py-1.5 text-xs font-semibold text-danger-strong disabled:opacity-50"
            >
              {tr("Use {drug}", { drug: alt.drug })} · {doseLabel(alt, patient.weightKg)}{" "}
              <ArrowRight className="size-3.5" />
            </Button>
          )}
        </motion.div>
      )}
      {alt && altSelected && <MedCard med={alt} online={online} onTrace={onTrace} />}
    </div>
  );
}

function OrderList({
  list,
  icon: Icon,
  title,
}: {
  list: "labs" | "imaging";
  icon: typeof FlaskConical;
  title: string;
}) {
  const { tr } = useT();
  const { patient, record, dispatch } = useKasa();
  const [custom, setCustom] = useState("");
  const customKey = list === "labs" ? "customLabs" : "customImaging";
  const customItems = (record[customKey] ?? []).map((name) => ({ name, suggested: false }));
  const opts = [
    ...patient[list],
    ...customItems.filter((c) => !patient[list].some((o) => o.name === c.name)),
  ];

  const addCustom = (e: FormEvent) => {
    e.preventDefault();
    if (!custom.trim()) return;
    dispatch({ type: "ADD_CUSTOM_ORDER", list, name: custom.trim() });
    setCustom("");
  };

  return (
    <div className="rounded-lg border border-border bg-card p-3.5">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        <Icon className="size-4 text-muted-foreground" /> {tr(title)}
      </h3>
      {opts.map((o) => {
        const on = record[list].includes(o.name);
        return (
          <label key={o.name} className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
            <input
              type="checkbox"
              checked={on}
              disabled={record.phase === "signed"}
              onChange={() => dispatch({ type: "TOGGLE_ORDER", list, name: o.name })}
              className="size-4 accent-primary"
            />
            <span className="flex-1">{tr(o.name)}</span>
            {o.suggested && (
              <span className="rounded-full bg-warning/15 px-1.5 text-[10px] font-semibold text-warning-strong">
                {tr("AI")}
              </span>
            )}
          </label>
        );
      })}
      {record.phase !== "signed" && (
        <form onSubmit={addCustom} className="mt-2.5 flex gap-1.5">
          <Input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder={list === "labs" ? tr("Add lab test…") : tr("Add imaging order…")}
            maxLength={80}
            className="h-8 text-xs"
          />
          <Button
            type="submit"
            size="icon"
            variant="outline"
            className="size-8 shrink-0"
            disabled={!custom.trim()}
          >
            <Plus className="size-3.5" />
          </Button>
        </form>
      )}
    </div>
  );
}

function EvidencePanel({ complaint, online }: { complaint: string; online: boolean }) {
  const { tr } = useT();
  const { dispatch } = useKasa();
  const [searchInput, setSearchInput] = useState("");
  const [drugQuery, setDrugQuery] = useState("");
  const [drugModalOpen, setDrugModalOpen] = useState(false);

  const activeQuery = (searchInput.trim() || complaint).slice(0, 100);
  const query = useQuery({
    queryKey: ["clinical-intel-evidence", activeQuery.toLowerCase()],
    queryFn: () => fetchClinicalEvidence(activeQuery),
    enabled: online && !!activeQuery,
    staleTime: 1000 * 60 * 30,
  });

  if (!online) {
    return (
      <div className="rounded-lg border border-border bg-secondary/40 p-4 text-center text-xs text-muted-foreground">
        <WifiOff className="mx-auto mb-2 size-5" />
        {tr("Live connection paused (simulated drop) — restore connection in sidebar to query Europe PMC, FDA, and disease hubs.")}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-border bg-card p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground">
            {tr("Any Disease in the World")}
          </p>
          <Link href="/reference" className="text-[11px] font-medium text-primary hover:underline">
            {tr("Full Hub")} →
          </Link>
        </div>
        <DiseaseIntelPanel
          compact
          initialQuery={complaint.split(",")[0]?.trim() ?? ""}
          onInsertIcd={(code, label) =>
            dispatch({ type: "ADD_SOAP", section: "A", text: `${code} — ${label}` })
          }
        />
      </div>

      <div className="rounded-lg border border-border bg-card p-3">
        <p className="mb-2 text-xs font-semibold text-foreground">
          {tr("Search Any Drug (RxNorm + openFDA)")}
        </p>
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (drugQuery.trim()) setDrugModalOpen(true);
          }}
        >
          <Input
            value={drugQuery}
            onChange={(e) => setDrugQuery(e.target.value)}
            placeholder={tr("e.g. Ceftriaxone, Metformin…")}
            className="h-8 text-xs"
          />
          <Button type="submit" size="sm" variant="outline" className="h-8 px-2.5 text-xs" disabled={!drugQuery.trim()}>
            <Search className="size-3.5" />
          </Button>
        </form>
        {drugQuery.trim() && (
          <DrugIntelDialog
            drug={drugQuery.trim()}
            open={drugModalOpen}
            onOpenChange={setDrugModalOpen}
          />
        )}
      </div>

      <div className="rounded-lg border border-border bg-card p-3">
        <p className="mb-2 text-xs font-semibold text-foreground">
          {tr("Clinical Evidence (Europe PMC / OpenAlex)")}
        </p>
        <Input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={tr("Topic: {topic}", { topic: complaint })}
          className="mb-3 h-8 text-xs"
        />
        {query.isLoading && (
          <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin text-primary" />
            {tr("Searching peer-reviewed literature…")}
          </div>
        )}
        {query.error && (
          <p className="text-xs text-danger-strong">
            {query.error instanceof Error ? query.error.message : tr("Search unavailable.")}
          </p>
        )}
        <ul className="space-y-2.5">
          {(query.data?.articles ?? []).map((art) => (
            <li key={art.id} className="border-b border-border pb-2.5 last:border-0 last:pb-0">
              <a
                href={art.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-1.5 text-xs font-medium text-foreground hover:text-primary"
              >
                <span className="flex-1 leading-snug">{art.title}</span>
                <ExternalLink className="mt-0.5 size-3 shrink-0 opacity-60 group-hover:opacity-100" />
              </a>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {art.journal} {art.year && `(${art.year})`} · {art.citedByCount} {tr("citations")}
                {art.isOpenAccess && (
                  <span className="ml-1.5 rounded bg-success/15 px-1 py-0.5 text-[10px] font-semibold text-success-strong">
                    OA
                  </span>
                )}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const KIND_DOT: Record<AuditEntry["kind"], string> = {
  view: "bg-muted-foreground/50",
  edit: "bg-primary",
  ai: "bg-warning",
  safety: "bg-destructive",
  sign: "bg-success",
  sync: "bg-success",
};

export function Inspector({ onTrace }: { onTrace: (id: string) => void }) {
  const { tr } = useT();
  const { patient, record, state, dispatch } = useKasa();
  const [tab, setTab] = useState<Tab>("meds");
  const [translating, setTranslating] = useState(false);
  const [translatedDischarge, setTranslatedDischarge] = useState("");
  const [translateError, setTranslateError] = useState("");

  const tabs: { key: Tab; label: string; icon: typeof Pill; count: number }[] = [
    { key: "meds", label: "Meds", icon: Pill, count: record.selectedMeds.length },
    {
      key: "orders",
      label: "Orders",
      icon: ClipboardList,
      count: record.labs.length + record.imaging.length,
    },
    { key: "evidence", label: "Ref", icon: BookOpen, count: 0 },
    { key: "audit", label: "Audit", icon: History, count: record.audit.length },
  ];

  const translateToFrench = async () => {
    if (!record.discharge.trim() || !state.online) return;
    setTranslating(true);
    setTranslateError("");
    try {
      const res = await translateInstruction(record.discharge, "en", "fr");
      setTranslatedDischarge(res.translatedText);
    } catch (e) {
      setTranslateError(e instanceof Error ? e.message : tr("Translation unavailable."));
    } finally {
      setTranslating(false);
    }
  };

  return (
    <motion.aside
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      className="flex h-full w-full shrink-0 flex-col border-l border-border bg-card xl:w-[340px]"
    >
      <div className="px-4 pt-5 pb-3 pr-12 xl:pr-4">
        <div className="mb-1 flex items-center gap-2 text-[11px] font-medium text-primary">
          <Pill className="size-3.5" /> KASA AI
        </div>
        <h2 className="text-lg font-semibold">{tr("Decision support")}</h2>
        <div className="mt-3 grid grid-cols-4 gap-1 rounded-[10px] bg-secondary p-1" role="tablist">
          {tabs.map((t) => (
            <Button
              variant="ghost"
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-all",
                tab === t.key ? "bg-card shadow-card" : "text-muted-foreground",
              )}
            >
              <t.icon className="size-3.5 shrink-0" />
              <span className="truncate">{tr(t.label)}</span>
              {t.count > 0 && (
                <span className="rounded-full bg-primary/12 px-1 text-[10px] font-semibold tabular-nums text-primary">
                  {t.count}
                </span>
              )}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-24">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="space-y-3"
          >
            {tab === "meds" &&
              (record.soap ? (
                <>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {tr(
                      "Doses adjusted for {age} y · {weight} kg. Checked against allergies and current medicines.",
                      { age: patient.age, weight: patient.weightKg },
                    )}
                  </p>
                  {patient.meds.map((m) => (
                    <MedCard key={m.id} med={m} online={state.online} onTrace={onTrace} />
                  ))}
                </>
              ) : (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  {tr("No medication draft yet.")}
                </p>
              ))}
            {tab === "orders" && (
              <>
                <OrderList list="labs" icon={FlaskConical} title="Lab requests" />
                <OrderList list="imaging" icon={ScanLine} title="Imaging orders" />
                <div className="rounded-lg border border-border bg-card p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                      <FileText className="size-4 text-muted-foreground" /> {tr("Discharge summary")}
                    </h3>
                    {state.online && record.discharge.trim() && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={translating}
                        onClick={translateToFrench}
                        className="h-7 gap-1 px-2 text-[11px] text-primary"
                        title={tr("Translate discharge summary to French")}
                      >
                        {translating ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Languages className="size-3.5" />
                        )}
                        FR
                      </Button>
                    )}
                  </div>
                  <textarea
                    value={record.discharge}
                    onChange={(e) => dispatch({ type: "DISCHARGE", text: e.target.value })}
                    disabled={record.phase === "signed"}
                    placeholder={tr("Drafted automatically with the SOAP note.")}
                    aria-label={tr("Discharge summary")}
                    rows={6}
                    className="w-full resize-none rounded-lg bg-secondary p-2 text-sm outline-hidden"
                  />
                  {translateError && (
                    <p className="mt-2 text-xs text-danger-strong">{translateError}</p>
                  )}
                  {translatedDischarge && (
                    <div className="mt-2.5 rounded-lg border border-primary/20 bg-accent/50 p-2.5 text-xs">
                      <p className="mb-1 font-semibold text-primary">
                        {tr("French patient handout (MyMemory)")}
                      </p>
                      <p className="whitespace-pre-wrap text-foreground">{translatedDischarge}</p>
                    </div>
                  )}
                </div>
              </>
            )}
            {tab === "evidence" && (
              <EvidencePanel complaint={patient.complaint} online={state.online} />
            )}
            {tab === "audit" && (
              <ol className="relative space-y-3 border-l border-border pl-4">
                {record.audit.length === 0 && (
                  <li className="text-sm text-muted-foreground">{tr("No activity yet.")}</li>
                )}
                {[...record.audit].reverse().map((a, i) => (
                  <li key={`${a.ts}-${i}`} className="relative">
                    <span
                      className={cn(
                        "absolute top-1.5 -left-[21px] size-2.5 rounded-full ring-2 ring-background",
                        KIND_DOT[a.kind],
                      )}
                    />
                    <div className="text-sm">{a.action}</div>
                    <div className="text-[11px] tabular-nums text-muted-foreground">
                      {a.actor} · {new Date(a.ts).toLocaleTimeString()}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}
