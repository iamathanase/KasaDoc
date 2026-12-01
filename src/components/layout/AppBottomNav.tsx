"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, HeartPulse, LifeBuoy, Stethoscope, Users } from "lucide-react";
import { useT } from "@/lib/i18n";

const item =
  "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

/** Mobile-only bottom navigation; desktop uses the sticky AppTopNav bar. */
export function AppBottomNav() {
  const { tr } = useT();
  const pathname = usePathname();

  return (
    <nav
      aria-label={tr("Main")}
      className="app-bottom-nav fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(8px,env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="nav-pill mx-auto flex max-w-lg items-stretch gap-1 rounded-[24px] border border-border p-1">
        <Link href="/" data-status={pathname === "/" ? "active" : undefined} className={item}>
          <Stethoscope className="size-4" />
          {tr("Consult")}
        </Link>
        <Link
          href="/patients"
          data-status={pathname.startsWith("/patients") ? "active" : undefined}
          className={item}
        >
          <Users className="size-4" />
          {tr("Patients")}
        </Link>
        <Link
          href="/reference"
          data-status={pathname.startsWith("/reference") ? "active" : undefined}
          className={item}
        >
          <BookOpen className="size-4" />
          {tr("Hub")}
        </Link>
        <Link
          href="/portal"
          data-status={pathname.startsWith("/portal") ? "active" : undefined}
          className={item}
        >
          <HeartPulse className="size-4" />
          {tr("Portal")}
        </Link>
        <Link
          href="/help"
          data-status={pathname.startsWith("/help") ? "active" : undefined}
          className={item}
        >
          <LifeBuoy className="size-4" />
          {tr("Help")}
        </Link>
      </div>
    </nav>
  );
}
