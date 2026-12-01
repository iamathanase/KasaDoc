"use client";

import { useT } from "@/lib/i18n";
import { AlertTriangle, Pill, ShieldCheck } from "lucide-react";
import { useKasa } from "@/lib/consultation/store";

export function SafetyHeader() {
  const { tr } = useT();
  const { patient, record } = useKasa();
  return (
    <header className="sticky top-14 z-10 border-b border-border bg-glass px-4 py-4 backdrop-blur-xl sm:px-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex min-w-0 items-center gap-3"><div className="hidden size-12 shrink-0 items-center justify-center rounded-full bg-accent text-lg font-semibold text-accent-foreground sm:flex" aria-hidden>{patient.name.split(" ").map((n) => n[0]).join("")}</div><div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{patient.name}</h1>
          <p className="text-xs text-muted-foreground tabular-nums">
            {patient.upid} · {patient.age} y · {patient.sex === "F" ? tr("Female") : tr("Male")} · {patient.weightKg} kg
          </p>
        </div></div>
        <div className="flex flex-wrap items-center gap-1.5">
          {patient.allergies.length === 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-1 text-xs font-semibold text-success-strong">
              <ShieldCheck className="size-3.5" /> {tr("No known drug allergies")}
            </span>
          ) : (
            patient.allergies.map((a) => (
              <span key={a.name} className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-1 text-xs font-semibold text-destructive-foreground" title={tr(a.reaction)}>
                <AlertTriangle className="size-3.5" /> {tr("Allergy:")} {a.name}
              </span>
            ))
          )}
          {patient.conditions.map((c) => (
            <span key={tr(c)} className="rounded bg-secondary px-2.5 py-1 text-xs font-medium">{tr(c)}</span>
          ))}
          {patient.currentMeds.map((m) => (
            <span key={m.name} className="inline-flex items-center gap-1 rounded border border-border bg-card px-2.5 py-1 text-xs">
              <Pill className="size-3 text-muted-foreground" /> {m.name} <span className="tabular-nums text-muted-foreground">{m.dose}</span>
            </span>
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3"><p className="text-sm text-muted-foreground">{tr(patient.complaint)}</p><span className="text-xs font-medium text-primary">{record.phase === "signed" ? tr("Completed") : record.phase === "draft" ? tr("In review") : tr("Current encounter")}</span></div>
    </header>
  );
}
