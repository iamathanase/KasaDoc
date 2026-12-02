"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Check,
  Circle,
  FileText,
  Keyboard,
  Menu,
  MessageSquareText,
  PanelRight,
} from "lucide-react";
import { AppBottomNav } from "@/components/layout/AppBottomNav";
import { AppTopNav } from "@/components/layout/AppTopNav";
import { ClientOnly } from "@/components/providers/ClientOnly";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { PATIENTS } from "@/lib/consultation/data";
import { KasaProvider, useKasa } from "@/lib/consultation/store";
import { useT } from "@/lib/i18n";
import { AmbientPill } from "./AmbientPill";
import { HoldToSign } from "./HoldToSign";
import { Inspector } from "./Inspector";
import { SafetyHeader } from "./SafetyHeader";
import { Sidebar } from "./Sidebar";
import { SoapEditor } from "./SoapEditor";
import { Transcript } from "./Transcript";
import { VitalsGrid } from "./VitalsGrid";

const SHORTCUTS = [
  ["/", "Search patient queue"],
  ["R", "Start / pause / resume recording"],
  ["I", "Toggle decision support panel"],
  ["[", "Collapse / expand sidebar"],
  ["1 – 3", "Switch active patient"],
  ["?", "Show keyboard shortcuts"],
] as const;

function Workspace() {
  const { tr } = useT();
  const { record, state, dispatch } = useKasa();
  const [collapsed, setCollapsed] = useState(false);
  const [inspector, setInspector] = useState(true);
  const [queueOpen, setQueueOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [pane, setPane] = useState<"note" | "transcript">("note");
  const [highlight, setHighlight] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const flash = useRef<number | null>(null);

  const trace = useCallback((id: string | null) => {
    if (flash.current) window.clearTimeout(flash.current);
    setHighlight(id);
    if (id) setPane("transcript");
  }, []);

  const traceSticky = useCallback((id: string) => {
    setHighlight(id);
    setPane("transcript");
    if (flash.current) window.clearTimeout(flash.current);
    flash.current = window.setTimeout(() => setHighlight(null), 2500);
  }, []);

  const toggleSupport = () => {
    if (window.matchMedia("(min-width: 1280px)").matches) setInspector((v) => !v);
    else setSupportOpen((v) => !v);
  };

  useEffect(() => {
    setQueueOpen(false);
  }, [state.activeId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        t.closest("input, textarea, [contenteditable], button") ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        if (window.matchMedia("(max-width: 1023px)").matches) setQueueOpen(true);
        else {
          setCollapsed(false);
          window.setTimeout(() => search.current?.focus(), 50);
        }
      } else if (e.key.toLowerCase() === "r") {
        if (record.phase === "idle") dispatch({ type: "PHASE", phase: "consent" });
        else if (record.phase === "listening") dispatch({ type: "PHASE", phase: "paused" });
        else if (record.phase === "paused") dispatch({ type: "PHASE", phase: "listening" });
      } else if (e.key === "i") toggleSupport();
      else if (e.key === "[") setCollapsed((v) => !v);
      else if (e.key === "?") setShortcutsOpen((v) => !v);
      else if (/^[1-9]$/.test(e.key)) {
        const p = PATIENTS[Number(e.key) - 1];
        if (p) dispatch({ type: "SELECT", id: p.id });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [record.phase, dispatch]);

  return (
    <div className="kasa-workspace flex min-h-dvh flex-col bg-background text-foreground">
      <AppTopNav
        leftSlot={
          <Button
            variant="ghost"
            size="icon"
            className="size-8 lg:hidden"
            aria-label={tr("Open patient queue")}
            title={tr("Patient queue")}
            onClick={() => setQueueOpen(true)}
          >
            <Menu className="size-4" />
          </Button>
        }
        rightSlot={
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              className="hidden size-8 rounded-full sm:inline-flex"
              onClick={() => setShortcutsOpen(true)}
              aria-label={tr("Keyboard shortcuts")}
              title={tr("Keyboard shortcuts (?)")}
            >
              <Keyboard className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 rounded-full px-2.5 text-xs"
              onClick={toggleSupport}
              aria-label={tr("Toggle decision support")}
              title={tr("Decision support")}
            >
              <PanelRight className="size-3.5" />
              <span className="hidden sm:inline">{tr("Support")}</span>
            </Button>
          </div>
        }
      />

      <div className="flex flex-1 items-start">
        <div className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] lg:block">
          <Sidebar ref={search} collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
        </div>

        <Sheet open={queueOpen} onOpenChange={setQueueOpen}>
          <SheetContent side="left" className="w-[300px] max-w-[90vw] p-0">
            <SheetTitle className="sr-only">{tr("Patient queue")}</SheetTitle>
            <SheetDescription className="sr-only">{tr("Select a patient from the queue.")}</SheetDescription>
            <Sidebar collapsed={false} onToggle={() => setQueueOpen(false)} />
          </SheetContent>
        </Sheet>

        <main className="kasa-main relative flex min-w-0 flex-1 flex-col">
          <SafetyHeader />
          <motion.div
            key={state.activeId}
            initial={{ opacity: 0.7, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="flex flex-1 flex-col gap-5 bg-card px-4 pt-5 pb-32 sm:px-7 md:pb-24"
          >
            <ol
              aria-label={tr("Encounter progress")}
              className="flex items-center gap-2 border-b border-border pb-4 text-xs sm:gap-3"
            >
              {["Encounter", "Draft", "Review", "Signed"].map((label, i) => {
                const stage =
                  record.phase === "signed"
                    ? 3
                    : record.phase === "draft"
                      ? 2
                      : record.phase === "synthesizing"
                        ? 1
                        : 0;
                return (
                  <li key={tr(label)} className="flex min-w-0 flex-1 items-center gap-1.5">
                    <span className={i <= stage ? "text-primary" : "text-muted-foreground/50"}>
                      {i < stage ? <Check className="size-4" /> : <Circle className="size-3" />}
                    </span>
                    <span
                      className={
                        i === stage
                          ? "truncate font-semibold text-primary"
                          : "truncate text-muted-foreground"
                      }
                    >
                      {tr(label)}
                    </span>
                  </li>
                );
              })}
            </ol>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">{tr("Patient vitals")}</h2>
                <span className="text-xs text-muted-foreground">{tr("At check-in")}</span>
              </div>
              <VitalsGrid />
            </div>

            <div
              className="consultation-switch flex gap-1 border-b border-border"
              role="tablist"
              aria-label={tr("Consultation view")}
            >
              <Button
                variant="ghost"
                role="tab"
                aria-selected={pane === "note"}
                onClick={() => setPane("note")}
                className={
                  pane === "note"
                    ? "rounded-none border-b-2 border-primary text-primary"
                    : "text-muted-foreground"
                }
              >
                <FileText /> {tr("Clinical note")}
              </Button>
              <Button
                variant="ghost"
                role="tab"
                aria-selected={pane === "transcript"}
                onClick={() => setPane("transcript")}
                className={
                  pane === "transcript"
                    ? "rounded-none border-b-2 border-primary text-primary"
                    : "text-muted-foreground"
                }
              >
                <MessageSquareText /> {tr("Transcript")}
              </Button>
            </div>

            <div className="consultation-grid">
              <div className={pane === "transcript" ? "consultation-pane" : "consultation-pane hidden"}>
                <Transcript highlight={highlight} />
              </div>
              <div className={pane === "note" ? "consultation-pane" : "consultation-pane hidden"}>
                <SoapEditor highlight={highlight} onTrace={trace} />
              </div>
            </div>

            <HoldToSign />
          </motion.div>
          <AmbientPill />
        </main>

        <div className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] xl:block">
          <AnimatePresence>{inspector && <Inspector onTrace={traceSticky} />}</AnimatePresence>
        </div>
      </div>

      <AppBottomNav />

      <Sheet open={supportOpen} onOpenChange={setSupportOpen}>
        <SheetContent className="w-[360px] max-w-[95vw] p-0">
          <SheetTitle className="sr-only">{tr("Decision support")}</SheetTitle>
          <SheetDescription className="sr-only">
            {tr("Review medication safety, orders, and consultation activity.")}
          </SheetDescription>
          <Inspector
            onTrace={(id) => {
              traceSticky(id);
              setSupportOpen(false);
            }}
          />
        </SheetContent>
      </Sheet>

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogTitle>{tr("Keyboard shortcuts")}</DialogTitle>
          <DialogDescription>
            {tr("Navigate the consultation workspace quickly without touching the mouse.")}
          </DialogDescription>
          <ul className="space-y-2.5 text-sm">
            {SHORTCUTS.map(([key, desc]) => (
              <li key={key} className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">{tr(desc)}</span>
                <kbd className="rounded border border-border bg-secondary px-2 py-0.5 font-mono text-xs font-semibold">
                  {key}
                </kbd>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function KasaApp() {
  return (
    <ClientOnly>
      <MotionConfig reducedMotion="user">
        <KasaProvider>
          <Workspace />
        </KasaProvider>
      </MotionConfig>
    </ClientOnly>
  );
}
