"use client";

import { useT } from "@/lib/i18n";
import { Activity, Droplets, HeartPulse, Scale, Thermometer } from "lucide-react";
import type { Vital } from "@/lib/consultation/types";
import { useKasa } from "@/lib/consultation/store";
import { cn } from "@/lib/utils";

const ICONS = { bp: Activity, hr: HeartPulse, temp: Thermometer, spo2: Droplets, wt: Scale } as const;

function Sparkline({ data, abnormal }: { data: number[]; abnormal: boolean }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${28 - ((v - min) / range) * 24}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" className="mt-1 h-5 w-full opacity-60" preserveAspectRatio="none" aria-hidden>
      <polyline points={pts} fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" className={abnormal ? "stroke-destructive" : "stroke-primary"} />
    </svg>
  );
}

function VitalCard({ v }: { v: Vital }) {
  const { tr } = useT();
  const Icon = ICONS[v.key as keyof typeof ICONS] ?? Activity;
  return (
    <div className={cn("rounded-lg border bg-card px-3 py-3", v.abnormal ? "border-destructive/30" : "border-border")}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className={cn("flex items-center gap-1.5 text-xs font-semibold", v.abnormal ? "text-danger-strong" : "text-muted-foreground")}>
          <Icon className="size-3.5" /> {tr(v.label)}
        </span>
        {v.note && <span className="rounded-full bg-destructive/12 px-1.5 py-0.5 text-[10px] font-semibold text-danger-strong">{tr(v.note)}</span>}
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className={cn("text-xl font-semibold tabular-nums", v.abnormal && "text-danger-strong")}>{v.value}</span>
        <span className="text-xs text-muted-foreground">{v.unit}</span>
      </div>
      <Sparkline data={v.history} abnormal={v.abnormal} />
    </div>
  );
}

export function VitalsGrid() {
  const { tr } = useT();
  const { patient } = useKasa();
  return (
    <section aria-label={tr("Vitals")} className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(120px,1fr))]">
      {patient.vitals.map((v) => <VitalCard key={v.key} v={v} />)}
    </section>
  );
}
