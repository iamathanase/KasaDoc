import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertOctagon, ArrowRight, Check, ClipboardList, FileText, History, Link2, Pill, Plus, ScanLine, FlaskConical } from "lucide-react";
import { checkConflicts, doseLabel } from "@/lib/conflicts";
import { allMeds, useKasa, type AuditEntry } from "@/lib/kasadoc-store";
import type { MedSuggestion } from "@/lib/kasadoc-types";
import { cn } from "@/lib/utils";

type Tab = "meds" | "orders" | "audit";

function MedCard({ med, onTrace }: { med: MedSuggestion; onTrace: (id: string) => void }) {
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
      <div className={cn("rounded-lg border bg-card p-3.5", conflict ? "border-destructive/40" : selected ? "border-primary/40" : "border-border")}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className={cn("font-semibold", conflict && "text-danger-strong line-through decoration-2")}>{med.drug}</div>
            <div className="text-xs text-muted-foreground">{tr(med.route)}</div>
          </div>
          <Button variant="ghost"
            disabled={locked || !!conflict}
            onClick={() => dispatch({ type: "TOGGLE_MED", med })}
            aria-label={tr(selected ? "Remove {drug}" : "Add {drug}", { drug: med.drug })}
            title={tr(selected ? "Remove {drug}" : "Add {drug}", { drug: med.drug })} className={cn("grid size-10 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-40", selected ? "bg-primary text-primary-foreground" : "bg-secondary")}
          >
            {selected ? <Check className="size-4" /> : <Plus className="size-4" />}
          </Button>
        </div>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
          <div><dt className="text-muted-foreground">{tr("Dose")}</dt><dd className="font-medium tabular-nums">{doseLabel(med, patient.weightKg)}</dd></div>
          <div><dt className="text-muted-foreground">{tr("Frequency")}</dt><dd className="font-medium">{tr(med.frequency)}</dd></div>
          <div><dt className="text-muted-foreground">{tr("Duration")}</dt><dd className="font-medium tabular-nums">{tr(med.duration)}</dd></div>
        </dl>
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="min-w-0">{med.rationale}</span>
          <Button variant="ghost" onClick={() => onTrace(med.sourceId)} title={tr("Show source in transcript")} className="inline-flex shrink-0 items-center gap-1 px-1 text-xs text-primary"><Link2 className="size-3" /> {tr("Source")}</Button>
        </div>
      </div>
      {conflict && (
        <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 text-danger-strong">
          <div className="flex items-center gap-2 text-sm font-semibold"><AlertOctagon className="size-4" /> {tr("Blocked —")} {conflict.i18n ? tr(...conflict.i18n.title) : tr(conflict.title)}</div>
          <p className="mt-1 text-xs text-danger-strong">{conflict.i18n ? tr(...conflict.i18n.detail) : tr(conflict.detail)}</p>
          {alt && !altSelected && (
            <Button variant="ghost"
              disabled={locked}
              onClick={() => dispatch({ type: "TOGGLE_MED", med: alt })}
              className="mt-2.5 h-auto min-h-10 inline-flex items-center gap-1.5 whitespace-normal rounded-lg border border-destructive/20 bg-card px-3 py-2 text-xs font-semibold text-danger-strong disabled:opacity-50"
            >
              {tr("Use {drug}", { drug: alt.drug })} · {doseLabel(alt, patient.weightKg)} <ArrowRight className="size-3.5" />
            </Button>
          )}
        </motion.div>
      )}
      {alt && altSelected && <MedCard med={alt} onTrace={onTrace} />}
    </div>
  );
}

function OrderList({ list, icon: Icon, title }: { list: "labs" | "imaging"; icon: typeof FlaskConical; title: string }) {
  const { tr } = useT();
  const { patient, record, dispatch } = useKasa();
  const opts = patient[list];
  return (
    <div className="rounded-lg border border-border bg-card p-3.5">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><Icon className="size-4 text-muted-foreground" /> {tr(title)}</h3>
      {opts.map((o) => {
        const on = record[list].includes(o.name);
        return (
          <label key={tr(o.name)} className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
            <input type="checkbox" checked={on} disabled={record.phase === "signed"} onChange={() => dispatch({ type: "TOGGLE_ORDER", list, name: o.name })} className="size-4 accent-primary" />
            <span className="flex-1">{tr(o.name)}</span>
            {o.suggested && <span className="rounded-full bg-warning/15 px-1.5 text-[10px] font-semibold text-warning-strong">{tr("AI")}</span>}
          </label>
        );
      })}
    </div>
  );
}

const KIND_DOT: Record<AuditEntry["kind"], string> = { view: "bg-muted-foreground/50", edit: "bg-primary", ai: "bg-warning", safety: "bg-destructive", sign: "bg-success", sync: "bg-success" };

export function Inspector({ onTrace }: { onTrace: (id: string) => void }) {
  const { tr } = useT();
  const { patient, record, dispatch } = useKasa();
  const [tab, setTab] = useState<Tab>("meds");
  const tabs: { key: Tab; label: string; icon: typeof Pill }[] = [
    { key: "meds", label: "Medications", icon: Pill },
    { key: "orders", label: "Orders", icon: ClipboardList },
    { key: "audit", label: "Audit", icon: History },
  ];

  return (
    <motion.aside initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 34 }} className="flex h-dvh w-full xl:w-[320px] shrink-0 flex-col border-l border-border bg-card">
      <div className="px-4 pt-5 pb-3 pr-12 xl:pr-4">
        <div className="mb-1 flex items-center gap-2 text-[11px] font-medium text-primary"><Pill className="size-3.5" /> KASA AI</div><h2 className="text-lg font-semibold">{tr("Decision support")}</h2>
        <div className="mt-3 grid grid-cols-3 gap-1 rounded-[10px] bg-secondary p-1" role="tablist">
          {tabs.map((t) => (
            <Button variant="ghost" key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={cn("flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition-all", tab === t.key ? "bg-card shadow-card" : "text-muted-foreground")}>
              <t.icon className="size-3.5" /> {tr(t.label)}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-4">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="space-y-3">
            {tab === "meds" && (record.soap ? (
              <>
                <p className="text-xs text-muted-foreground tabular-nums">{tr("Doses adjusted for {age} y · {weight} kg. Checked against allergies and current medicines.", { age: patient.age, weight: patient.weightKg })}</p>
                {patient.meds.map((m) => <MedCard key={m.id} med={m} onTrace={onTrace} />)}
              </>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">{tr("No medication draft yet.")}</p>
            ))}
            {tab === "orders" && (
              <>
                <OrderList list="labs" icon={FlaskConical} title="Lab requests" />
                <OrderList list="imaging" icon={ScanLine} title="Imaging orders" />
                <div className="rounded-lg border border-border bg-card p-3.5">
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><FileText className="size-4 text-muted-foreground" /> {tr("Discharge summary")}</h3>
                  <textarea
                    value={record.discharge}
                    onChange={(e) => dispatch({ type: "DISCHARGE", text: e.target.value })}
                    disabled={record.phase === "signed"}
                    placeholder={tr("Drafted automatically with the SOAP note.")}
                    aria-label={tr("Discharge summary")}
                    rows={8}
                    className="w-full resize-none rounded-lg bg-secondary p-2 text-sm outline-hidden"
                  />
                </div>
              </>
            )}
            {tab === "audit" && (
              <ol className="relative space-y-3 border-l border-border pl-4">
                {record.audit.length === 0 && <li className="text-sm text-muted-foreground">{tr("No activity yet.")}</li>}
                {[...record.audit].reverse().map((a, i) => (
                  <li key={`${a.ts}-${i}`} className="relative">
                    <span className={cn("absolute top-1.5 -left-[21px] size-2.5 rounded-full ring-2 ring-background", KIND_DOT[a.kind])} />
                    <div className="text-sm">{a.action}</div>
                    <div className="text-[11px] text-muted-foreground tabular-nums">{a.actor} · {new Date(a.ts).toLocaleTimeString()}</div>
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
