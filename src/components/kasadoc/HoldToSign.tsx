import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Fingerprint, Lock } from "lucide-react";
import { CLINICIAN } from "@/lib/kasadoc-data";
import { allMeds, useKasa } from "@/lib/kasadoc-store";

const HOLD_MS = 1400;

export function HoldToSign() {
  const { tr } = useT();
  const { record, state, dispatch } = useKasa();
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

  if (record.phase === "signed") {
    return (
      <div className="flex items-center gap-3 border-t border-success/25 py-4">
        <CheckCircle2 className="size-6 shrink-0 text-success" />
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">{tr("Signed & finalized")}</div>
          <div className="text-xs text-muted-foreground">
            {record.synced ? tr("Demo prescription and orders finalized") : tr("Demo saved on this device · pending simulated sync")}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-border py-4">
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold">{CLINICIAN.name}</div>
        <div className="text-xs text-muted-foreground tabular-nums">
          {CLINICIAN.credential} · {tr(meds.length === 1 ? "{n} medication" : "{n} medications", { n: meds.length })} · {tr("{n} lab", { n: record.labs.length })} · {tr("{n} imaging", { n: record.imaging.length })}
        </div>
      </div>
      <Button variant="ghost"
        disabled={!ready}
        onPointerDown={begin}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onBlur={cancel}
        onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); begin(); } }}
        onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") cancel(); }}
        className="relative h-12 w-full sm:w-52 shrink-0 touch-none overflow-hidden rounded-full bg-primary font-semibold text-primary-foreground select-none disabled:bg-secondary disabled:text-muted-foreground"
      >
        <motion.span className="absolute inset-y-0 left-0 bg-success" style={{ width: `${progress * 100}%` }} />
        <span className="relative flex items-center justify-center gap-2 text-sm">
          {ready ? <Fingerprint className="size-5" /> : <Lock className="size-4" />}
          {ready ? (progress > 0 ? tr("Keep holding…") : tr("Hold to sign")) : tr("Draft required")}
        </span>
      </Button>
    </div>
  );
}
