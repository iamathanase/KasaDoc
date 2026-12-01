"use client";

import { useT } from "@/lib/i18n";
import { X } from "lucide-react";
import { Icd10Search } from "@/components/clinical/Icd10Search";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SOAP_HEADINGS, VITAL_KEYS, VITAL_LABELS, type SoapDraft } from "@/lib/clinical/schemas";

export type Vitals = Record<(typeof VITAL_KEYS)[number], string>;
export type Diagnosis = { code: string; label: string };
export const emptySoap: SoapDraft = { subjective: "", objective: "", assessment: "", plan: "" };
export const emptyVitals = Object.fromEntries(VITAL_KEYS.map((k) => [k, ""])) as Vitals;

type Props = { soap: SoapDraft; vitals: Vitals; diagnoses: Diagnosis[]; disabled: boolean; aiAssisted: boolean; onSoap: (s: SoapDraft) => void; onVitals: (v: Vitals) => void; onDiagnoses: (d: Diagnosis[]) => void };
export function StructuredNote({ soap, vitals, diagnoses, disabled, aiAssisted, onSoap, onVitals, onDiagnoses }: Props) {
  const { tr } = useT();
  return <div className="space-y-5">
    <fieldset className="rounded-xl border border-border bg-card p-4"><legend className="px-1 text-sm font-semibold">{tr("Vitals")}</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{VITAL_KEYS.map((k) => <div key={k} className="min-w-0 space-y-1"><Label htmlFor={`vital-${k}`} className="text-xs text-muted-foreground">{VITAL_LABELS[k]}</Label><Input id={`vital-${k}`} maxLength={20} disabled={disabled} value={vitals[k]} onChange={(e) => onVitals({ ...vitals, [k]: e.target.value })} className="h-10" /></div>)}</div>
    </fieldset>
    {SOAP_HEADINGS.map(([k, h]) => <div key={k} className="space-y-2"><Label htmlFor={`soap-${k}`} className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-md bg-accent text-xs font-bold text-primary">{h[0]}</span>{h}{aiAssisted && <span className="text-xs font-normal text-warning-strong">{tr("AI draft \u00b7 review")}</span>}</Label><Textarea id={`soap-${k}`} maxLength={7000} disabled={disabled} value={soap[k]} onChange={(e) => onSoap({ ...soap, [k]: e.target.value })} className="min-h-24 bg-card" /></div>)}
    <div className="space-y-2"><p className="text-sm font-medium">{tr("Possible diagnosis codes (ICD-10)")}</p>
      <Icd10Search
        disabled={disabled}
        onSelect={(match) => {
          if (diagnoses.some((d) => d.code === match.code)) return;
          onDiagnoses([...diagnoses, { code: match.code, label: match.label }].slice(0, 10));
        }}
      />
      {diagnoses.length === 0 ? <p className="text-xs text-muted-foreground">{tr("None yet. Search NIH ICD-10-CM above or let Kasa AI suggest codes.")}</p> :
        <ul className="flex flex-wrap gap-2">{diagnoses.map((d) => <li key={d.code} className="flex max-w-full items-center gap-2 rounded-full border border-border bg-card py-1 pl-3 pr-1 text-xs"><span className="font-mono font-semibold text-primary">{d.code}</span><span className="truncate">{d.label}</span><button type="button" disabled={disabled} aria-label={`Remove ${d.code}`} onClick={() => onDiagnoses(diagnoses.filter((x) => x.code !== d.code))} className="grid size-7 place-items-center rounded-full hover:bg-muted"><X className="size-3.5" /></button></li>)}</ul>}
    </div>
  </div>;
}
