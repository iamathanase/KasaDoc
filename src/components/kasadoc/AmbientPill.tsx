import { useT } from "@/lib/i18n";
import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, CheckCircle2, Mic, Pause, Play, ShieldCheck, Sparkles, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LANG_LABEL } from "@/lib/kasadoc-data";
import { useKasa } from "@/lib/kasadoc-store";
import { cn } from "@/lib/utils";
import { FloatingDock } from "./FloatingDock";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function AmbientPill() {
  const { tr } = useT();
  const { record, patient, dispatch } = useKasa();
  const { phase } = record;
  const reduced = useReducedMotion();
  const current = patient.transcript[Math.max(record.revealed - 1, 0)];
  useEffect(() => {
    if (phase !== "listening") return;
    const t = window.setInterval(() => dispatch({ type: "TICK" }), 1000);
    return () => window.clearInterval(t);
  }, [phase, dispatch]);
  useEffect(() => {
    if (phase !== "synthesizing") return;
    const t = window.setTimeout(() => dispatch({ type: "SYNTH_DONE" }), 2400);
    return () => window.clearTimeout(t);
  }, [phase, dispatch]);

  return (
    <FloatingDock>
      <motion.div layout transition={{ duration: reduced ? 0 : 0.25 }} className="w-fit max-w-full" data-testid="ambient-pill">
        <AnimatePresence mode="wait" initial={false}>
          {phase === "idle" && <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-4 pr-5">
            <Button size="touch" title={tr("Start ambient note")} aria-label={tr("Start ambient note")} onClick={() => dispatch({ type: "PHASE", phase: "consent" })} className="size-14 rounded-full bg-accent text-accent-foreground hover:bg-accent/90 shadow-none [&_svg]:size-6"><Mic /></Button>
            <div><div className="text-sm font-semibold">Kasa AI</div><div className="text-xs text-dock-foreground/65">{tr("Demo session")}</div></div>
            <span className="ml-2 size-2 rounded-full bg-success" />
          </motion.div>}
          {phase === "consent" && <motion.div key="consent" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex max-w-lg flex-wrap items-center gap-3 p-2 sm:flex-nowrap">
            <ShieldCheck className="size-5 shrink-0 text-success" />
            <div className="min-w-0 flex-1 text-sm"><div className="font-semibold">{tr("Patient consent")}</div><p className="text-xs text-dock-foreground/70">{tr("Has {name} agreed to recording? This session is simulated.", { name: patient.name.split(" ")[0] ?? "" })}</p></div>
            <Button size="touch" variant="ghost" className="dock-action" title={tr("Cancel")} aria-label={tr("Cancel")} onClick={() => dispatch({ type: "PHASE", phase: "idle" })}><X /></Button>
            <Button size="touch" className="bg-success text-dock hover:bg-success/90" title={tr("Patient consents")} aria-label={tr("Patient consents")} onClick={() => dispatch({ type: "PHASE", phase: "listening" })}><Check /></Button>
          </motion.div>}
          {(phase === "listening" || phase === "paused") && <motion.div key="live" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-3 pl-3">
            <div className="flex h-8 w-10 items-center justify-center gap-[3px]" aria-hidden>{Array.from({ length: 8 }, (_, i) => <motion.span key={i} className={cn("w-[3px] rounded-full", phase === "listening" ? "bg-success" : "bg-warning")} animate={phase === "listening" && !reduced ? { height: [5, 10 + (i * 7) % 20, 5] } : { height: 4 }} transition={{ duration: 0.8 + i * 0.08, repeat: Infinity }} />)}</div>
            <div className="min-w-20"><div className="text-sm font-semibold tabular-nums">{fmt(record.elapsed)} <span className="ml-1 text-[10px] font-normal text-dock-foreground/65">{phase === "paused" ? tr("PAUSED") : tr("DEMO")}</span></div><div className="text-xs text-dock-foreground/65">{phase === "paused" ? tr("Privacy pause") : tr(LANG_LABEL[current?.lang ?? "en"])}</div></div>
            <Button size="touch" variant="ghost" className="dock-action" aria-label={phase === "listening" ? tr("Pause for privacy") : tr("Resume recording")} title={phase === "listening" ? tr("Pause for privacy") : tr("Resume recording")} onClick={() => dispatch({ type: "PHASE", phase: phase === "listening" ? "paused" : "listening" })}>{phase === "listening" ? <Pause /> : <Play />}</Button>
            <Button size="touch" className="bg-dock-foreground text-dock hover:bg-dock-foreground/90" aria-label={tr("End & draft")} title={tr("End & draft")} onClick={() => dispatch({ type: "FINISH" })}><Square className="fill-current" /></Button>
          </motion.div>}
          {phase === "synthesizing" && <motion.div key="synth" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-3 px-5 py-3" role="status"><Sparkles className="size-5 animate-pulse text-warning" /><span className="text-sm">{tr("Preparing demo draft…")}</span></motion.div>}
          {phase === "draft" && <motion.div key="draft" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-3 px-5 py-3" role="status"><Sparkles className="size-5 text-warning" /><div className="text-sm font-semibold">{tr("Draft ready")} <span className="ml-2 text-xs font-normal text-dock-foreground/65">{tr("Awaiting your review")}</span></div></motion.div>}
          {phase === "signed" && <motion.div key="signed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-3 px-5 py-3" role="status"><CheckCircle2 className="size-5 text-success" /><span className="text-sm font-semibold">{tr("Consultation signed")}</span></motion.div>}
        </AnimatePresence>
      </motion.div>
    </FloatingDock>
  );
}
