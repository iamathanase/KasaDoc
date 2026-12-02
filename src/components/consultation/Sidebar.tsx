"use client";

import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { forwardRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronsLeft, ChevronsRight, CloudOff, CheckCircle2, QrCode, RotateCcw, Search, Stethoscope, Users, CircleUserRound } from "lucide-react";
import { PATIENTS } from "@/lib/consultation/data";
import { useKasa, type Status } from "@/lib/consultation/store";
import { cn } from "@/lib/utils";

const STATUS: Record<Status, { label: string; dot: string }> = {
  waiting: { label: "Waiting", dot: "bg-muted-foreground/40" },
  "checked-in": { label: "Checked in", dot: "bg-primary" },
  "in-consult": { label: "In consult", dot: "bg-warning" },
  signed: { label: "Signed", dot: "bg-success" },
};

export const Sidebar = forwardRef<HTMLInputElement, { collapsed: boolean; onToggle: () => void }>(function Sidebar({ collapsed, onToggle }, searchRef) {
  const { tr } = useT();
  const { state, dispatch } = useKasa();
  const [q, setQ] = useState("");
  const [scanMsg, setScanMsg] = useState("");
  const list = PATIENTS.filter((p) => `${p.name} ${p.upid}`.toLowerCase().includes(q.toLowerCase().trim()));

  const scan = () => {
    const next = PATIENTS.find((p) => state.records[p.id]?.status === "waiting") ?? PATIENTS[0];
    if (!next) return;
    setScanMsg(tr("Demo check-in · {id}", { id: next.upid }));
    dispatch({ type: "SELECT", id: next.id });
    window.setTimeout(() => setScanMsg(""), 2500);
  };

  return (
    <motion.aside
      animate={{ width: collapsed ? 72 : 264 }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      className="relative z-10 flex h-full shrink-0 flex-col border-r border-border bg-sidebar"
    >
      <div className="flex items-center gap-2.5 px-4 pt-6 pb-5">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
          <Stethoscope className="size-5" />
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div className="text-xl font-semibold">KasaDoc</div>
            <div className="text-[10px] font-medium text-muted-foreground">{tr("CLINICAL WORKSPACE")}</div>
          </div>
        )}
        <Button variant="ghost" onClick={onToggle} aria-label={collapsed ? tr("Expand sidebar") : tr("Collapse sidebar")} title={collapsed ? tr("Expand sidebar") : tr("Collapse sidebar")} className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary">
          {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
        </Button>
      </div>

      {!collapsed && (
        <div className="px-3">
          <div className="flex gap-2">
            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-secondary px-2.5 text-sm">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                ref={searchRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && list[0]) dispatch({ type: "SELECT", id: list[0].id });
                  if (e.key === "Escape") e.currentTarget.blur();
                }}
                placeholder={tr("Name or patient ID")}
                aria-label={tr("Search patients")}
                className="min-w-0 flex-1 bg-transparent outline-hidden placeholder:text-muted-foreground"
              />
              <kbd className="rounded border border-border bg-card px-1 text-[10px] text-muted-foreground">/</kbd>
            </label>
            <Button variant="ghost" onClick={scan} aria-label={tr("Demo patient check-in")} title={tr("Demo patient check-in")} className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-secondary text-foreground hover:bg-accent">
              <QrCode className="size-4" />
            </Button>
          </div>
          <div className="h-5 pt-1 text-xs text-primary">{scanMsg}</div>
        </div>
      )}

      <div className={cn("px-4 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground", collapsed && "sr-only")}>
        <span className="flex items-center gap-2"><Users className="size-3.5" /> {tr("Patient queue")} <span className="ml-auto rounded bg-card px-1.5 py-0.5 tabular-nums">{PATIENTS.length}</span></span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-2">
        {list.map((p, i) => {
          const rec = state.records[p.id];
          const st = STATUS[rec?.status ?? "waiting"];
          const active = state.activeId === p.id;
          return (
            <Button variant="ghost"
              key={p.id}
              onClick={() => dispatch({ type: "SELECT", id: p.id })}
              title={collapsed ? p.name : undefined}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg h-auto min-h-20 px-3 py-3 text-left transition-colors",
                active ? "bg-card text-foreground shadow-card ring-1 ring-border" : "hover:bg-sidebar-accent",
              )}
            >
              <div className={cn("relative grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", active ? "bg-primary/12" : "bg-secondary")}>
                {p.name.split(" ").map((n) => n[0]).join("")}
                <span className={cn("absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-sidebar", st.dot)} />
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{p.name}</span>
                    <span className={cn("shrink-0 text-[11px] tabular-nums", active ? "text-accent-foreground/80" : "text-muted-foreground")}>{p.arrival}</span>
                  </div>
                  <div className={cn("truncate text-xs", active ? "text-accent-foreground/80" : "text-muted-foreground")}>
                    {tr(st.label)} · {tr(p.complaint)}
                  </div>
                </div>
              )}
              {!collapsed && <kbd className={cn("hidden shrink-0 text-[10px] lg:block", active ? "text-accent-foreground/70" : "text-muted-foreground/70")}>{i + 1}</kbd>}
            </Button>
          );
        })}
        {list.length === 0 && !collapsed && <p className="px-3 py-6 text-sm text-muted-foreground">{tr("No matching patients")}</p>}
      </nav>

      <div className="space-y-2 border-t border-border p-3">
        {!collapsed && <div className="mb-4 flex items-center gap-2.5 px-2"><CircleUserRound className="size-8 text-primary" /><div className="min-w-0"><p className="text-xs font-semibold">Dr. Efua Owusu</p><p className="truncate text-[10px] text-muted-foreground">Asokwa Community Clinic</p></div></div>}
        <Button variant="ghost"
          onClick={() => dispatch({ type: "TOGGLE_ONLINE" })}
          role="switch"
          aria-checked={state.online}
          aria-label={tr("Clinic connection")}
          title={
            state.online
              ? tr("Live clinical APIs, disease lookup, and cloud sync active")
              : tr("Simulated connection drop — local draft queue active")
          }
          className={cn(
            "flex w-full items-center gap-2 rounded-full px-3 py-2 text-xs font-medium transition-colors",
            state.online ? "bg-success/12 text-success-strong" : "bg-secondary text-foreground",
          )}
        >
          {state.online ? <CheckCircle2 className="size-4 shrink-0" /> : <CloudOff className="size-4 shrink-0" />}
          {!collapsed && (
            <>
              <span className="flex-1 text-left">{state.online ? tr("Live APIs connected") : tr("Simulated drop")}</span>
              {!state.online && state.queue.length > 0 && <span className="rounded-full bg-warning px-1.5 text-[10px] tabular-nums text-foreground">{state.queue.length}</span>}
              <span className={cn("relative h-4 w-7 rounded-full transition-colors", state.online ? "bg-success" : "bg-muted-foreground/30")}>
                <span className={cn("absolute top-0.5 size-3 rounded-full bg-card shadow-sm transition-all", state.online ? "left-3.5" : "left-0.5")} />
              </span>
            </>
          )}
        </Button>
        {!collapsed && (
          <Button variant="ghost"
            onClick={() => {
              if (window.confirm(tr("Reset all demo patients to their starting state?"))) dispatch({ type: "RESET" });
            }}
            className="flex w-full items-center gap-2 px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" /> {tr("Reset demo")}
          </Button>
        )}
      </div>
    </motion.aside>
  );
});
