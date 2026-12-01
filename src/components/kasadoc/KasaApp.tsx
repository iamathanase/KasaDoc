import { LanguageSwitcher, useT } from "@/lib/i18n";
import { KasaLogo } from "@/components/brand/KasaLogo";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { ChevronRight, Menu, PanelRight, MessageSquareText, FileText, Check, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { PATIENTS } from "@/lib/kasadoc-data";
import { KasaProvider, useKasa } from "@/lib/kasadoc-store";
import { AmbientPill } from "./AmbientPill";
import { HoldToSign } from "./HoldToSign";
import { Inspector } from "./Inspector";
import { SafetyHeader } from "./SafetyHeader";
import { Sidebar } from "./Sidebar";
import { SoapEditor } from "./SoapEditor";
import { Transcript } from "./Transcript";
import { VitalsGrid } from "./VitalsGrid";
import { AppBottomNav } from "@/components/AppBottomNav";

function Workspace() {
  const { tr } = useT();
  const { record, state, dispatch } = useKasa();
  const [collapsed, setCollapsed] = useState(false);
  const [inspector, setInspector] = useState(true);
  const [queueOpen, setQueueOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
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
  useEffect(() => { setQueueOpen(false); }, [state.activeId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable], button") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") { e.preventDefault(); if (window.matchMedia("(max-width: 767px)").matches) setQueueOpen(true); else { setCollapsed(false); window.setTimeout(() => search.current?.focus(), 50); } }
      else if (e.key.toLowerCase() === "r") {
        if (record.phase === "idle") dispatch({ type: "PHASE", phase: "consent" });
        else if (record.phase === "listening") dispatch({ type: "PHASE", phase: "paused" });
        else if (record.phase === "paused") dispatch({ type: "PHASE", phase: "listening" });
      } else if (e.key === "i") toggleSupport();
      else if (e.key === "[") setCollapsed((v) => !v);
      else if (/^[1-9]$/.test(e.key)) { const p = PATIENTS[Number(e.key) - 1]; if (p) dispatch({ type: "SELECT", id: p.id }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [record.phase, dispatch]);

  return (
    <div className="kasa-workspace flex overflow-hidden bg-background text-foreground">
      <div className="hidden md:block"><Sidebar ref={search} collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} /></div>
      <Sheet open={queueOpen} onOpenChange={setQueueOpen}><SheetContent side="left" className="w-[310px] max-w-[90vw] p-0 [&>button]:top-20"><SheetTitle className="sr-only">{tr("Patient queue")}</SheetTitle><SheetDescription className="sr-only">{tr("Choose a demo patient.")}</SheetDescription><Sidebar collapsed={false} onToggle={() => setQueueOpen(false)} /></SheetContent></Sheet>
      <main className="kasa-main relative flex min-w-0 flex-1 flex-col overflow-y-auto">
        <div className="flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-7">
          <div className="flex items-center gap-3"><Button variant="ghost" size="icon" className="md:hidden" aria-label={tr("Open patient queue")} title={tr("Patient queue")} onClick={() => setQueueOpen(true)}><Menu /></Button><KasaLogo /><span className="text-sm font-semibold">KasaDoc <span className="ml-2 hidden font-normal text-muted-foreground sm:inline">{tr("/ Encounters")}</span></span></div>
          <div className="flex items-center gap-2"><LanguageSwitcher /><span className="hidden sm:inline rounded-full border border-warning/25 bg-warning/10 px-2.5 py-1 text-[11px] font-medium text-warning-strong">{tr("Demo workspace")}</span><Button variant="outline" size="icon" className="rounded-full" onClick={toggleSupport} aria-label={tr("Toggle decision support")} title={tr("Decision support")}><PanelRight /></Button></div>
        </div>
        <section className="bg-background px-4 pt-5 pb-1 sm:px-7" aria-label={tr("Today")}>
          <h1 className="text-2xl font-bold tracking-tight">{tr("Hi, Doctor")}</h1>
          <p className="text-sm font-medium">{tr("You have patients waiting today")}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) setQueueOpen(true); else setCollapsed(false); }} className="kasa-card kasa-card-action grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-left"><span className="min-w-0"><span className="block text-sm font-semibold text-primary">{tr("View patient queue")}</span><span className="block text-xs text-muted-foreground">{tr("Pick the next patient and start the visit.")}</span></span><ChevronRight className="size-5 shrink-0 text-primary" /></button>
            <button type="button" onClick={toggleSupport} className="kasa-card kasa-card-action grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-left"><span className="min-w-0"><span className="block text-sm font-semibold text-primary">{tr("Decision support")}</span><span className="block text-xs text-muted-foreground">{tr("Medicine safety, orders and visit activity.")}</span></span><ChevronRight className="size-5 shrink-0 text-primary" /></button>
          </div>
        </section>
        <SafetyHeader />
        <div className="flex flex-1 flex-col gap-5 bg-card px-4 pt-5 pb-8 sm:px-7" key={state.activeId}>
          <ol aria-label={tr("Encounter progress")} className="flex items-center gap-3 border-b border-border pb-5 text-xs">{["Encounter", "Draft", "Review", "Signed"].map((label, i) => { const stage = record.phase === "signed" ? 3 : record.phase === "draft" ? 2 : record.phase === "synthesizing" ? 1 : 0; return <li key={tr(label)} className="flex min-w-0 flex-1 items-center gap-2"><span className={i <= stage ? "text-primary" : "text-muted-foreground/50"}>{i < stage ? <Check className="size-4" /> : <Circle className="size-3" />}</span><span className={i === stage ? "font-semibold text-primary" : "text-muted-foreground"}>{tr(label)}</span></li>; })}</ol>
          <div><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">{tr("Patient vitals")}</h2><span className="text-xs text-muted-foreground">{tr("At check-in")}</span></div><VitalsGrid /></div>
          <div className="consultation-switch flex gap-1 border-b border-border" role="tablist" aria-label={tr("Consultation view")}><Button variant="ghost" role="tab" aria-selected={pane === "note"} onClick={() => setPane("note")} className={pane === "note" ? "rounded-none border-b-2 border-primary text-primary" : "text-muted-foreground"}><FileText /> {tr("Clinical note")}</Button><Button variant="ghost" role="tab" aria-selected={pane === "transcript"} onClick={() => setPane("transcript")} className={pane === "transcript" ? "rounded-none border-b-2 border-primary text-primary" : "text-muted-foreground"}><MessageSquareText /> {tr("Transcript")}</Button></div>
          <div className="consultation-grid"><div className={pane === "transcript" ? "consultation-pane" : "consultation-pane hidden"}><Transcript highlight={highlight} /></div><div className={pane === "note" ? "consultation-pane" : "consultation-pane hidden"}><SoapEditor highlight={highlight} onTrace={trace} /></div></div>
          <HoldToSign />
        </div>
        <AmbientPill />
        <div className="h-5 shrink-0" />
      </main>
      <div className="hidden xl:block"><AnimatePresence>{inspector && <Inspector onTrace={traceSticky} />}</AnimatePresence></div>
      <AppBottomNav />
      <Sheet open={supportOpen} onOpenChange={setSupportOpen}><SheetContent className="w-[360px] max-w-[95vw] p-0"><SheetTitle className="sr-only">{tr("Decision support")}</SheetTitle><SheetDescription className="sr-only">{tr("Review medication safety, orders, and consultation activity.")}</SheetDescription><Inspector onTrace={(id) => { traceSticky(id); setSupportOpen(false); }} /></SheetContent></Sheet>
    </div>
  );
}
export function KasaApp() { return <MotionConfig reducedMotion="user"><KasaProvider><Workspace /></KasaProvider></MotionConfig>; }
