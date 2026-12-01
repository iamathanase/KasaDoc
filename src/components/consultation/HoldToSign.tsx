"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Fingerprint, Lock, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CLINICIAN } from "@/lib/consultation/data";
import { allMeds, useKasa } from "@/lib/consultation/store";
import { useT } from "@/lib/i18n";

const HOLD_MS = 1400;

export function HoldToSign() {
  const { tr } = useT();
  const { patient, record, state, dispatch } = useKasa();
  const [progress, setProgress] = useState(0);
  const raf = useRef<number | null>(null);
  const start = useRef(0);
  const ready = record.phase === "draft";
  const meds = allMeds(state.activeId).filter((m) => record.selectedMeds.includes(m.id));

  const cancel = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    setProgress(0);
  };
  const begin = () => {
    if (!ready || raf.current) return;
    start.current = performance.now();
    const step = (t: number) => {
      const p = Math.min((t - start.current) / HOLD_MS, 1);
      setProgress(p);
      if (p >= 1) {
        raf.current = null;
        setProgress(0);
        dispatch({ type: "SIGN" });
        return;
      }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };

  const printSummary = () => {
    const w = window.open("", "_blank", "width=720,height=900");
    if (!w) return;
    const esc = (s: string) =>
      s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const soapHtml = (record.soap ?? [])
      .map((item) => `<li><b>[${esc(item.section)}]</b> ${esc(item.text)}</li>`)
      .join("");
    const medsHtml = meds.map((m) => `<li>${esc(m.drug)} (${esc(m.frequency)})</li>`).join("");
    w.document.write(
      `<title>${esc(patient.name)} — KasaDoc</title>` +
        `<body style="font-family:system-ui;padding:32px;line-height:1.5">` +
        `<h2>${esc(CLINICIAN.clinic)}</h2>` +
        `<p><b>Patient:</b> ${esc(patient.name)} (${esc(patient.upid)})<br>` +
        `<b>Clinician:</b> ${esc(CLINICIAN.name)} (${esc(CLINICIAN.credential)})</p>` +
        `<h3>Clinical Note</h3><ul>${soapHtml || "<li>Not documented</li>"}</ul>` +
        (medsHtml ? `<h3>Medications</h3><ul>${medsHtml}</ul>` : "") +
        (record.discharge ? `<h3>Discharge Summary</h3><p>${esc(record.discharge)}</p>` : "") +
        `</body>`,
    );
    w.document.close();
    w.print();
  };

  if (record.phase === "signed") {
    return (
      <div className="flex flex-wrap items-center gap-3 border-t border-success/25 py-4">
        <CheckCircle2 className="size-6 shrink-0 text-success" />
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">{tr("Signed & finalized")}</div>
          <div className="text-xs text-muted-foreground">
            {record.synced
              ? tr("Demo prescription and orders finalized")
              : tr("Demo saved on this device · pending simulated sync")}
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={printSummary}>
          <Printer className="size-4" />
          {tr("Print summary")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-border py-4">
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold">{CLINICIAN.name}</div>
        <div className="text-xs tabular-nums text-muted-foreground">
          {CLINICIAN.credential} ·{" "}
          {tr(meds.length === 1 ? "{n} medication" : "{n} medications", { n: meds.length })} ·{" "}
          {tr("{n} lab", { n: record.labs.length })} ·{" "}
          {tr("{n} imaging", { n: record.imaging.length })}
        </div>
      </div>
      <Button
        variant="ghost"
        disabled={!ready}
        onPointerDown={begin}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onBlur={cancel}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            begin();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") cancel();
        }}
        className="relative h-12 w-full shrink-0 touch-none select-none overflow-hidden rounded-full bg-primary font-semibold text-primary-foreground disabled:bg-secondary disabled:text-muted-foreground sm:w-52"
      >
        <motion.span
          className="absolute inset-y-0 left-0 bg-success"
          style={{ width: `${progress * 100}%` }}
        />
        <span className="relative flex items-center justify-center gap-2 text-sm">
          {ready ? <Fingerprint className="size-5" /> : <Lock className="size-4" />}
          {ready ? (progress > 0 ? tr("Keep holding…") : tr("Hold to sign")) : tr("Draft required")}
        </span>
      </Button>
    </div>
  );
}
