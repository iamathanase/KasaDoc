"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  Info,
  Loader2,
  Pill,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fetchDrugMonograph } from "@/lib/api/clinical-intel";
import { useT } from "@/lib/i18n";

export function DrugIntelButton({
  drug,
  disabled = false,
}: {
  drug: string;
  disabled?: boolean;
}) {
  const { tr } = useT();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="h-7 gap-1 px-2 text-xs text-primary hover:bg-accent"
        title={tr("Live FDA / RxNorm monograph for {drug}", { drug })}
      >
        <Info className="size-3.5" />
        {tr("FDA / RxNorm")}
      </Button>
      <DrugIntelDialog drug={drug} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function DrugIntelDialog({
  drug,
  open,
  onOpenChange,
}: {
  drug: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { tr } = useT();
  const query = useQuery({
    queryKey: ["clinical-intel-drug", drug.toLowerCase()],
    queryFn: () => fetchDrugMonograph(drug),
    enabled: open && !!drug.trim(),
    staleTime: 1000 * 60 * 30,
  });

  const data = query.data;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pill className="size-4 text-primary" />
            {drug}
          </DialogTitle>
          <DialogDescription>
            {tr("Live public pharmacology reference (NIH RxNorm, RxTerms, openFDA, DailyMed).")}
          </DialogDescription>
        </DialogHeader>

        {query.isLoading && (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            {tr("Fetching official drug monograph…")}
          </div>
        )}

        {query.error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-danger-strong">
            {query.error instanceof Error
              ? query.error.message
              : tr("Could not reach public drug reference APIs.")}
          </p>
        )}

        {data && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              {data.rxcui && (
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-primary">
                  RxCUI: {data.rxcui}
                </span>
              )}
              {data.sources.map((src) => (
                <span
                  key={src}
                  className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                >
                  {src}
                </span>
              ))}
            </div>

            {data.recalls.length > 0 && (
              <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-3.5 text-danger-strong">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide">
                  <ShieldAlert className="size-4" />
                  {tr("Recent FDA Recall Notices")}
                </p>
                <ul className="space-y-1.5 text-xs">
                  {data.recalls.map((r) => (
                    <li key={r.recallNumber}>
                      <span className="font-semibold">{r.classification || r.recallNumber}</span>{" "}
                      {r.date && <span>({r.date})</span>}: {r.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data.boxedWarning && (
              <div className="rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-warning-strong">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide">
                  <AlertTriangle className="size-4" />
                  {tr("FDA Boxed Warning")}
                </p>
                <p className="text-xs leading-relaxed">{data.boxedWarning}</p>
              </div>
            )}

            {data.strengthsAndForms.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {tr("Standard Strengths & Forms (RxTerms)")}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {data.strengthsAndForms.map((s) => (
                    <span
                      key={s}
                      className="rounded-md border border-border bg-secondary px-2 py-0.5 text-xs"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {data.indications && (
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {tr("Indications & Usage (openFDA)")}
                </h3>
                <p className="text-xs leading-relaxed text-foreground">{data.indications}</p>
              </div>
            )}

            {data.contraindications && (
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {tr("Contraindications / Do Not Use")}
                </h3>
                <p className="text-xs leading-relaxed text-foreground">{data.contraindications}</p>
              </div>
            )}

            {data.interactions && (
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {tr("Drug Interactions")}
                </h3>
                <p className="text-xs leading-relaxed text-foreground">{data.interactions}</p>
              </div>
            )}

            {data.warnings && (
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {tr("Warnings")}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{data.warnings}</p>
              </div>
            )}

            {data.dailymedLabels.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {tr("Official Package Inserts (NIH DailyMed)")}
                </h3>
                <ul className="space-y-1.5">
                  {data.dailymedLabels.map((lbl) => (
                    <li key={lbl.setId}>
                      <a
                        href={lbl.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
                      >
                        <BookOpen className="size-3.5 shrink-0" />
                        <span className="truncate">{lbl.title}</span>
                        <ExternalLink className="size-3 shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data.sources.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {tr("No matching public monograph entries were found for this drug name.")}
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
