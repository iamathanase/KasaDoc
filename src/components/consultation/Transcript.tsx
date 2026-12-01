"use client";

import { useT } from "@/lib/i18n";
import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MessageSquareText } from "lucide-react";
import { LANG_LABEL } from "@/lib/consultation/data";
import { useKasa } from "@/lib/consultation/store";
import { cn } from "@/lib/utils";

export function Transcript({ highlight }: { highlight: string | null }) {
  const { tr } = useT();
  const { patient, record } = useKasa();
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  const scroller = useRef<HTMLDivElement>(null);
  const lines = patient.transcript.slice(0, record.revealed);

  useEffect(() => {
    if (highlight) refs.current[highlight]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlight]);
  useEffect(() => {
    if (record.phase === "listening") scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [record.revealed, record.phase]);

  return (
    <section className="kasa-panel flex min-h-0 flex-col bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-1 py-4">
        <h2 className="text-sm font-semibold">{tr("Live transcript")}</h2>
        <span className="text-xs text-muted-foreground">{tr("Twi · English · French")}</span>
      </div>
      <div ref={scroller} className="flex-1 space-y-5 overflow-y-auto px-1 py-5">
        {lines.length === 0 && (
          <div className="grid h-full place-items-center py-16 text-center text-sm text-muted-foreground">
            <div>
              <MessageSquareText className="mx-auto mb-4 size-9 text-primary/50" />
              {tr("No conversation yet")}
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {lines.map((l) => {
            const clin = l.speaker === "clinician";
            return (
              <motion.div
                key={l.id}
                ref={(el) => { refs.current[l.id] = el; }}
                data-line-id={l.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                className={cn("flex flex-col", clin ? "items-end" : "items-start")}
              >
                <span className="mb-1 px-1 text-[11px] font-medium text-muted-foreground">
                  {clin ? tr("Clinician") : tr("Patient")} · {tr(LANG_LABEL[l.lang])}
                </span>
                <div
                  className={cn(
                    "max-w-[88%] rounded-2xl px-3.5 py-2 text-sm transition-all duration-300",
                    clin ? "rounded-br-md bg-accent text-accent-foreground" : "rounded-bl-md bg-secondary",
                    highlight === l.id && "ring-3 ring-warning ring-offset-2 ring-offset-card",
                  )}
                >
                  <p className={cn(l.translation && "italic")}>{l.original}</p>
                  {l.translation && <p className={cn("mt-1 border-t pt-1 text-[13px]", clin ? "border-primary/15 text-accent-foreground/80" : "border-border text-muted-foreground")}>{l.translation}</p>}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </section>
  );
}
