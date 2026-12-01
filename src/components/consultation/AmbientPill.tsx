"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LANG_LABEL } from "@/lib/consultation/data";
import { useKasa } from "@/lib/consultation/store";
import { useT } from "@/lib/i18n";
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
    const t = window.setTimeout(() => dispatch({ type: "SYNTH_DONE" }), 1800);
    return () => window.clearTimeout(t);
  }, [phase, dispatch]);

  return (
    <FloatingDock>
      <motion.div
        layout
        transition={{ duration: reduced ? 0 : 0.2 }}
        className="w-fit max-w-full"
        data-testid="ambient-pill"
      >
        <AnimatePresence mode="wait" initial={false}>
          {phase === "idle" && (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2.5 pr-2"
            >
              <Button
                size="touch"
                title={tr("Start ambient note")}
                aria-label={tr("Start ambient note")}
                onClick={() => dispatch({ type: "PHASE", phase: "consent" })}
                className="size-10 rounded-full bg-accent text-accent-foreground shadow-none hover:bg-accent/90 [&_svg]:size-4"
              >
                <Mic />
              </Button>
              <div className="leading-tight">
                <div className="text-xs font-semibold">Kasa AI</div>
                <div className="text-[11px] text-dock-foreground/65">{tr("Start note")}</div>
              </div>
              <span className="ml-1 size-2 rounded-full bg-success" />
            </motion.div>
          )}
          {phase === "consent" && (
            <motion.div
              key="consent"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex max-w-md flex-wrap items-center gap-2 px-1 py-0.5 sm:flex-nowrap"
            >
              <ShieldCheck className="size-4 shrink-0 text-success" />
              <div className="min-w-0 flex-1 text-xs">
                <span className="font-semibold">{tr("Patient consent")}: </span>
                <span className="text-dock-foreground/75">
                  {tr("Has {name} agreed to recording?", {
                    name: patient.name.split(" ")[0] ?? "",
                  })}
                </span>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="dock-action size-8 rounded-full"
                title={tr("Cancel")}
                aria-label={tr("Cancel")}
                onClick={() => dispatch({ type: "PHASE", phase: "idle" })}
              >
                <X className="size-3.5" />
              </Button>
              <Button
                size="icon"
                className="size-8 rounded-full bg-success text-dock hover:bg-success/90"
                title={tr("Patient consents")}
                aria-label={tr("Patient consents")}
                onClick={() => dispatch({ type: "PHASE", phase: "listening" })}
              >
                <Check className="size-3.5" />
              </Button>
            </motion.div>
          )}
          {(phase === "listening" || phase === "paused") && (
            <motion.div
              key="live"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 pl-1.5"
            >
              <div className="flex h-6 w-8 items-center justify-center gap-[2px]" aria-hidden>
                {Array.from({ length: 6 }, (_, i) => (
                  <motion.span
                    key={i}
                    className={cn(
                      "w-[2.5px] rounded-full",
                      phase === "listening" ? "bg-success" : "bg-warning",
                    )}
                    animate={
                      phase === "listening" && !reduced
                        ? { height: [4, 8 + ((i * 6) % 14), 4] }
                        : { height: 4 }
                    }
                    transition={{ duration: 0.8 + i * 0.08, repeat: Infinity }}
                  />
                ))}
              </div>
              <div className="min-w-16 leading-tight">
                <div className="text-xs font-semibold tabular-nums">
                  {fmt(record.elapsed)}{" "}
                  <span className="text-[10px] font-normal text-dock-foreground/65">
                    {phase === "paused" ? tr("PAUSED") : tr("LIVE")}
                  </span>
                </div>
                <div className="text-[10px] text-dock-foreground/65">
                  {phase === "paused"
                    ? tr("Privacy pause")
                    : tr(LANG_LABEL[current?.lang ?? "en"])}
                </div>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="dock-action size-8 rounded-full"
                aria-label={phase === "listening" ? tr("Pause for privacy") : tr("Resume recording")}
                title={phase === "listening" ? tr("Pause for privacy") : tr("Resume recording")}
                onClick={() =>
                  dispatch({ type: "PHASE", phase: phase === "listening" ? "paused" : "listening" })
                }
              >
                {phase === "listening" ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              </Button>
              <Button
                size="icon"
                className="size-8 rounded-full bg-dock-foreground text-dock hover:bg-dock-foreground/90"
                aria-label={tr("End & draft")}
                title={tr("End & draft")}
                onClick={() => dispatch({ type: "FINISH" })}
              >
                <Square className="size-3 fill-current" />
              </Button>
            </motion.div>
          )}
          {phase === "synthesizing" && (
            <motion.div
              key="synth"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 px-3 py-1.5"
              role="status"
            >
              <Sparkles className="size-4 animate-pulse text-warning" />
              <span className="text-xs font-medium">{tr("Preparing demo draft…")}</span>
            </motion.div>
          )}
          {phase === "draft" && (
            <motion.div
              key="draft"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 px-2.5 py-1"
              role="status"
            >
              <Sparkles className="size-4 text-warning" />
              <div className="text-xs font-semibold">
                {tr("Draft ready")}{" "}
                <span className="hidden font-normal text-dock-foreground/65 sm:inline">
                  · {tr("Awaiting review")}
                </span>
              </div>
            </motion.div>
          )}
          {phase === "signed" && (
            <motion.div
              key="signed"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 px-2 py-0.5"
              role="status"
            >
              <CheckCircle2 className="size-4 text-success" />
              <span className="text-xs font-semibold">{tr("Consultation signed")}</span>
              <Button
                size="icon"
                variant="ghost"
                className="dock-action size-7 rounded-full"
                title={tr("Restart visit")}
                aria-label={tr("Restart visit")}
                onClick={() => dispatch({ type: "RESET_PATIENT" })}
              >
                <RotateCcw className="size-3" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </FloatingDock>
  );
}
