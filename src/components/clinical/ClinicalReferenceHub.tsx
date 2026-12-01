"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  ExternalLink,
  Globe,
  Languages,
  Loader2,
  Pill,
  Search,
  ShieldAlert,
} from "lucide-react";
import { DiseaseIntelPanel } from "@/components/clinical/DiseaseIntelPanel";
import { DrugIntelDialog } from "@/components/clinical/DrugIntelDialog";
import { Icd10Search } from "@/components/clinical/Icd10Search";
import { AppBottomNav } from "@/components/layout/AppBottomNav";
import { AppTopNav } from "@/components/layout/AppTopNav";
import { ClientOnly } from "@/components/providers/ClientOnly";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  fetchClinicalEvidence,
  fetchPublicHealth,
  translateInstruction,
} from "@/lib/api/clinical-intel";
import type { Icd10Match } from "@/lib/clinical/public-apis";
import { useT } from "@/lib/i18n";

export function ClinicalReferenceHub() {
  return (
    <ClientOnly>
      <ClinicalReferenceContent />
    </ClientOnly>
  );
}

function ClinicalReferenceContent() {
  const { tr } = useT();
  const [drugInput, setDrugInput] = useState("Artemether");
  const [activeDrug, setActiveDrug] = useState("");
  const [drugOpen, setDrugOpen] = useState(false);

  const [selectedIcd, setSelectedIcd] = useState<Icd10Match | null>(null);

  const [litInput, setLitInput] = useState("falciparum malaria artemether");
  const [litQuery, setLitQuery] = useState("falciparum malaria artemether");

  const [sourceText, setSourceText] = useState(
    "Take 2 tablets twice daily with fatty food for 3 days. Return immediately if vomiting persists.",
  );
  const [translatedText, setTranslatedText] = useState("");
  const [translating, setTranslating] = useState(false);
  const [translateDir, setTranslateDir] = useState<"en-fr" | "fr-en">("en-fr");

  const evidence = useQuery({
    queryKey: ["hub-evidence", litQuery],
    queryFn: () => fetchClinicalEvidence(litQuery),
    enabled: !!litQuery.trim(),
    staleTime: 1000 * 60 * 30,
  });

  const publicHealth = useQuery({
    queryKey: ["hub-public-health", "Ghana"],
    queryFn: () => fetchPublicHealth("Ghana"),
    staleTime: 1000 * 60 * 15,
  });

  const openDrug = (e: FormEvent) => {
    e.preventDefault();
    if (!drugInput.trim()) return;
    setActiveDrug(drugInput.trim());
    setDrugOpen(true);
  };

  const runTranslate = async (e: FormEvent) => {
    e.preventDefault();
    if (!sourceText.trim()) return;
    setTranslating(true);
    try {
      const [from, to] = translateDir === "en-fr" ? (["en", "fr"] as const) : (["fr", "en"] as const);
      const res = await translateInstruction(sourceText, from, to);
      setTranslatedText(res.translatedText);
    } finally {
      setTranslating(false);
    }
  };

  return (
    <main className="min-h-dvh bg-background pb-24 md:pb-12">
      <AppTopNav />

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {tr("Clinical Intelligence & Public APIs Hub")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr(
              "Live non-PII global disease encyclopedia, pharmacology, ICD-10-CM codes, peer-reviewed literature, FDA recall alerts, and discharge translation powered by NIH RxNorm, MedlinePlus, DailyMed, openFDA, ClinicalTables, Wikipedia Medical, Europe PMC, OpenAlex, disease.sh & MyMemory.",
            )}
          </p>
        </div>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold">
            <Globe className="size-4 text-primary" />
            {tr("Universal Disease & Condition Knowledge Engine")}
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">
            {tr(
              "Look up any disease or symptom mentioned by a patient anywhere in the world — returns clinical summary, ICD-10-CM codes, related conditions, and recent research.",
            )}
          </p>
          <DiseaseIntelPanel initialQuery="Malaria" />
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-1 flex items-center gap-2 text-base font-semibold">
              <Pill className="size-4 text-primary" />
              {tr("Drug Monograph & FDA Safety Lookup")}
            </h2>
            <p className="mb-4 text-xs text-muted-foreground">
              {tr("Queries NIH RxNorm, RxTerms, openFDA Drug Labels & Recalls, and DailyMed.")}
            </p>
            <form onSubmit={openDrug} className="flex gap-2">
              <Input
                value={drugInput}
                onChange={(e) => setDrugInput(e.target.value)}
                placeholder={tr("Enter drug name (e.g. Amoxicillin, Warfarin, Ibuprofen)…")}
                className="h-10"
              />
              <Button type="submit" disabled={!drugInput.trim()}>
                <Search className="size-4" />
                {tr("Lookup")}
              </Button>
            </form>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {["Amoxicillin", "Artemether", "Ibuprofen", "Warfarin", "Metformin", "Amlodipine"].map(
                (quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => {
                      setDrugInput(quick);
                      setActiveDrug(quick);
                      setDrugOpen(true);
                    }}
                    className="rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-medium hover:border-primary/40 hover:bg-accent"
                  >
                    {quick}
                  </button>
                ),
              )}
            </div>
            {activeDrug && (
              <DrugIntelDialog drug={activeDrug} open={drugOpen} onOpenChange={setDrugOpen} />
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-1 flex items-center gap-2 text-base font-semibold">
              <Activity className="size-4 text-primary" />
              {tr("ICD-10-CM & MedlinePlus Finder")}
            </h2>
            <p className="mb-4 text-xs text-muted-foreground">
              {tr("Live diagnosis code search via NIH NLM ClinicalTables & MedlinePlus Connect.")}
            </p>
            <Icd10Search onSelect={(match) => setSelectedIcd(match)} />
            {selectedIcd && (
              <div className="mt-4 rounded-xl border border-primary/25 bg-accent/40 p-3.5 text-sm">
                <p className="font-mono text-xs font-bold text-primary">{selectedIcd.code}</p>
                <p className="mt-0.5 font-medium">{selectedIcd.label}</p>
                <a
                  href={`https://medlineplus.gov/search/?query=${encodeURIComponent(selectedIcd.label)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  {tr("Open MedlinePlus topic")} <ExternalLink className="size-3" />
                </a>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-1 flex items-center gap-2 text-base font-semibold">
              <BookOpen className="size-4 text-primary" />
              {tr("Peer-Reviewed Clinical Evidence (Europe PMC)")}
            </h2>
            <p className="mb-4 text-xs text-muted-foreground">
              {tr("Search open-access studies, clinical guidelines, and citation metrics.")}
            </p>
            <form
              className="mb-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setLitQuery(litInput.trim());
              }}
            >
              <Input
                value={litInput}
                onChange={(e) => setLitInput(e.target.value)}
                placeholder={tr("Search clinical condition or treatment…")}
                className="h-10"
              />
              <Button type="submit" variant="outline">
                <Search className="size-4" />
              </Button>
            </form>
            {evidence.isLoading && (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                {tr("Querying Europe PMC…")}
              </div>
            )}
            <ul className="space-y-3">
              {(evidence.data?.articles ?? []).map((a) => (
                <li key={a.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                  <a
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-1.5 text-sm font-medium hover:text-primary"
                  >
                    <span className="flex-1">{a.title}</span>
                    <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  </a>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {a.journal} {a.year && `(${a.year})`} · {a.citedByCount} {tr("citations")}
                    {a.isOpenAccess && (
                      <span className="ml-2 rounded bg-success/15 px-1.5 py-0.5 text-[10px] font-semibold text-success-strong">
                        Open Access
                      </span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-6">
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-1 flex items-center gap-2 text-base font-semibold">
                <Languages className="size-4 text-primary" />
                {tr("Patient Instruction Translator (EN ↔ FR)")}
              </h2>
              <p className="mb-3 text-xs text-muted-foreground">
                {tr("Translate generic non-identifying medication instructions via MyMemory API.")}
              </p>
              <form onSubmit={runTranslate} className="space-y-3">
                <Textarea
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  rows={3}
                  maxLength={500}
                  className="text-sm"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={translateDir}
                    onChange={(e) => setTranslateDir(e.target.value as "en-fr" | "fr-en")}
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="en-fr">English → Français</option>
                    <option value="fr-en">Français → English</option>
                  </select>
                  <Button type="submit" size="sm" disabled={translating || !sourceText.trim()}>
                    {translating && <Loader2 className="size-3.5 animate-spin" />}
                    {tr("Translate")}
                  </Button>
                </div>
              </form>
              {translatedText && (
                <div className="mt-3 rounded-xl border border-primary/20 bg-accent/40 p-3 text-sm">
                  {translatedText}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-2 flex items-center gap-2 text-base font-semibold">
                <Globe className="size-4 text-primary" />
                {tr("Ghana Public Health & FDA Drug Recalls")}
              </h2>
              {publicHealth.isLoading && (
                <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  {tr("Loading live telemetry…")}
                </div>
              )}
              {publicHealth.data && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-secondary/60 p-3 text-center">
                    <div>
                      <p className="text-[11px] text-muted-foreground">{tr("Country")}</p>
                      <p className="text-sm font-semibold">{publicHealth.data.country}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">{tr("Population")}</p>
                      <p className="text-sm font-semibold tabular-nums">
                        {publicHealth.data.population
                          ? `${(publicHealth.data.population / 1_000_000).toFixed(1)}M`
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">{tr("COVID Surveillance")}</p>
                      <p className="text-sm font-semibold tabular-nums">
                        {publicHealth.data.cases?.toLocaleString() ?? "—"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-danger-strong">
                      <ShieldAlert className="size-3.5" />
                      {tr("Latest FDA Pharmaceutical Recall Feed")}
                    </p>
                    <ul className="space-y-2 text-xs">
                      {publicHealth.data.recentDrugRecalls.map((r) => (
                        <li key={r.recallNumber} className="border-b border-border pb-2 last:border-0 last:pb-0">
                          <p className="font-medium text-foreground">{r.product}</p>
                          <p className="text-muted-foreground">
                            {r.classification} · {r.date} — {r.reason}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <AppBottomNav />
    </main>
  );
}
