"use client";

import { useT } from "@/lib/i18n";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Pill, Plus, Printer, X } from "lucide-react";
import { DrugIntelButton } from "@/components/clinical/DrugIntelDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSafety } from "@/lib/api/clinical";
import { ALLERGY_GROUPS, FORMULARY, prescriptionConflict, prescriptionLine } from "@/lib/clinical/formulary";

type Props = { patientId: string; patientName: string; weightKg: number | null; allergyGroups: string[]; currentMedIds: string[]; selected: string[]; onSelected: (ids: string[]) => void; disabled: boolean; onError: (m: string) => void; onStatus: (m: string) => void };
export function PrescribePanel({ patientId, patientName, weightKg, allergyGroups, currentMedIds, selected, onSelected, disabled, onError, onStatus }: Props) {
  const { tr } = useT();
  const queryClient = useQueryClient();
  const [weight, setWeight] = useState(weightKg?.toString() ?? ""); const [allergies, setAllergies] = useState(allergyGroups); const [current, setCurrent] = useState(currentMedIds); const [saving, setSaving] = useState(false);
  const saved = { allergyGroups, currentMedIds };
  const dirty = weight !== (weightKg?.toString() ?? "") || allergies.join() !== allergyGroups.join() || current.join() !== currentMedIds.join();
  const saveSafety = async () => {
    const w = weight.trim() ? Number(weight) : null;
    if (w !== null && !(w >= 0.5 && w <= 400)) { onError("Enter a weight between 0.5 and 400 kg."); return; }
    setSaving(true);
    try { await updateSafety({ patientId, weightKg: w, allergyGroups: allergies, currentMedIds: current }); await queryClient.invalidateQueries({ queryKey: ["private-patient", patientId] }); onSelected([]); onStatus("Safety details saved. Prescriptions re-checked."); }
    catch (e) { onError(e instanceof Error ? e.message : tr("Safety details could not be saved.")); } finally { setSaving(false); }
  };
  const toggle = (list: string[], id: string) => list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  const lines = selected.map((id) => prescriptionLine(id, weightKg)).filter((l) => !!l);
  const print = () => {
    const w = window.open("", "_blank", "width=720,height=900"); if (!w) { onError(tr("Allow pop-ups to print the prescription.")); return; }
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    w.document.write(`<title>${esc(tr("Prescription"))}</title><body style="font-family:system-ui;padding:32px"><h2>${esc(tr("KasaDoc prescription"))}</h2><p><b>${esc(tr("Patient"))}:</b> ${esc(patientName)}<br><b>${esc(tr("Weight"))}:</b> ${weightKg ?? esc(tr("not recorded"))} kg<br><b>${esc(tr("Date"))}:</b> ${new Date().toLocaleDateString("en-GH")}</p><ol>${lines.map((l) => `<li><b>${esc(l!.drug)}</b> — ${esc(tr(l!.dose))}, ${esc(tr(l!.route))}, ${esc(tr(l!.frequency))}, ${esc(tr("for {duration}", { duration: tr(l!.duration) }))}</li>`).join("")}</ol><p style="margin-top:48px">${esc(tr("Clinician signature"))}: ______________________</p><p style="color:#a00;font-size:12px">${esc(tr("Pilot \u00b7 test data only. Verify doses before dispensing."))}</p></body>`);
    w.document.close(); w.print();
  };
  return <section className="space-y-5"><h2 className="flex items-center gap-2 text-sm font-semibold"><Pill className="size-4 text-primary" />{tr("Prescribe safely")}</h2>
    <details className="rounded-xl border border-border bg-card p-4" open={!weightKg}><summary className="cursor-pointer text-sm font-medium">{tr("Weight, allergies & current medicines")}</summary>
      <div className="mt-4 space-y-4">
        <div className="space-y-1"><Label htmlFor="rx-weight">{tr("Weight (kg)")}</Label><Input id="rx-weight" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className="h-10 max-w-32" /></div>
        <div><p className="mb-2 text-xs font-medium text-muted-foreground">{tr("Allergies")}</p><div className="space-y-2">{ALLERGY_GROUPS.map((g) => <label key={g.id} className="flex items-center gap-2 text-sm"><Checkbox checked={allergies.includes(g.id)} onCheckedChange={() => setAllergies(toggle(allergies, g.id))} />{g.label}</label>)}</div></div>
        <div><p className="mb-2 text-xs font-medium text-muted-foreground">{tr("Already taking")}</p><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{FORMULARY.map((m) => <label key={m.id} className="flex items-center gap-2 text-sm"><Checkbox checked={current.includes(m.id)} onCheckedChange={() => setCurrent(toggle(current, m.id))} />{m.drug}</label>)}</div></div>
        <Button type="button" variant="outline" disabled={!dirty || saving} onClick={saveSafety}>{saving ? tr("Saving\u2026") : tr("Save safety details")}</Button>
      </div>
    </details>
    <ul className="space-y-2">{FORMULARY.map((m) => {
      const on = selected.includes(m.id); const conflict = on ? null : prescriptionConflict(m.id, saved, selected);
      const line = prescriptionLine(m.id, weightKg);
      return <li key={m.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 ${conflict ? "border-destructive/40 bg-destructive/5" : on ? "border-primary bg-accent" : "border-border bg-card"}`}>
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-1.5"><p className="text-sm font-medium">{m.drug}</p><DrugIntelButton drug={m.drug} /></div>{conflict ? <p className="flex items-start gap-1 text-xs text-danger-strong"><Ban className="mt-0.5 size-3 shrink-0" />{conflict.i18n ? tr(...conflict.i18n.title) : tr(conflict.title)}: {conflict.i18n ? tr(...conflict.i18n.detail) : tr(conflict.detail)}</p> : <p className="text-xs text-muted-foreground">{tr(line?.dose ?? "")} · {tr(m.frequency)} · {tr(m.duration)}</p>}</div>
        <Button type="button" size="icon" variant={on ? "default" : "outline"} disabled={disabled || !!conflict} aria-label={on ? `Remove ${m.drug}` : `Add ${m.drug}`} onClick={() => onSelected(toggle(selected, m.id))}>{on ? <X /> : <Plus />}</Button>
      </li>;
    })}</ul>
    {dirty && <p className="text-xs text-warning-strong">{tr("Save safety details to apply them to the checks.")}</p>}
    <Button type="button" variant="outline" disabled={lines.length === 0} onClick={print}><Printer />Print prescription ({lines.length})</Button>
  </section>;
}
