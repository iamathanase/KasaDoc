import { useT } from "@/lib/i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { GripVertical, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clampDock, type DockPosition } from "@/lib/dock-position";

export function FloatingDock({ children }: { children: ReactNode }) {
  const { tr } = useT();
  const dock = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startY: number; original: DockPosition } | null>(null);
  const [position, setPosition] = useState<DockPosition | null>(null);
  const constrain = (value: DockPosition) => clampDock(value, { width: window.innerWidth, height: window.innerHeight }, { width: dock.current?.offsetWidth ?? 300, height: dock.current?.offsetHeight ?? 80 });
  const remember = (value: DockPosition) => { try { localStorage.setItem("kasadoc-dock-position", JSON.stringify(value)); } catch { /* UI preference only. */ } };
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem("kasadoc-dock-position") ?? "null");
      if (value && typeof value === "object" && "x" in value && "y" in value && typeof value.x === "number" && typeof value.y === "number" && Number.isFinite(value.x) && Number.isFinite(value.y)) setPosition(constrain({ x: value.x, y: value.y }));
    } catch { /* Start in the default position. */ }
    const resize = () => setPosition((p) => p ? constrain(p) : null);
    window.addEventListener("resize", resize);
    const observer = new ResizeObserver(resize);
    if (dock.current) observer.observe(dock.current);
    return () => { window.removeEventListener("resize", resize); observer.disconnect(); };
  }, []);
  return <div ref={dock} className="floating-dock ai-dock fixed z-40 flex w-max max-w-[calc(100vw-24px)] items-center gap-1 rounded-[32px] p-2" style={position ? { left: position.x, top: position.y, bottom: "auto", transform: "none" } : undefined} data-testid="floating-dock">
    <Button variant="ghost" size="icon" className="h-11 w-7 shrink-0 touch-none rounded-full text-dock-foreground/60 hover:bg-dock-foreground/10 hover:text-dock-foreground" title={tr("Move AI controls; arrow keys also move")} aria-label={tr("Move AI controls")}
      onPointerDown={(e) => { const rect = dock.current?.getBoundingClientRect(); if (!rect) return; e.currentTarget.setPointerCapture(e.pointerId); const original = { x: rect.x, y: rect.y }; drag.current = { startX: e.clientX, startY: e.clientY, original }; setPosition(original); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; setPosition(constrain({ x: d.original.x + e.clientX - d.startX, y: d.original.y + e.clientY - d.startY })); }}
      onPointerUp={(e) => { drag.current = null; if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); const rect = dock.current?.getBoundingClientRect(); if (rect) remember(constrain({ x: rect.x, y: rect.y })); }}
      onPointerCancel={() => { drag.current = null; }}
      onKeyDown={(e) => { const delta = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; const rect = dock.current?.getBoundingClientRect(); if (!delta || !rect) return; e.preventDefault(); const next = constrain({ x: rect.x + (delta[0] ?? 0), y: rect.y + (delta[1] ?? 0) }); setPosition(next); remember(next); }}><GripVertical className="size-4" /></Button>
    <div className="min-w-0 flex-1">{children}</div>
    <Button variant="ghost" size="icon" className="size-8 shrink-0 rounded-full text-dock-foreground/60 hover:bg-dock-foreground/10 hover:text-dock-foreground" aria-label={tr("Reset AI position")} title={tr("Reset AI position")} onClick={() => { setPosition(null); try { localStorage.removeItem("kasadoc-dock-position"); } catch { /* optional preference */ } }}><RotateCcw className="size-3.5" /></Button>
  </div>;
}