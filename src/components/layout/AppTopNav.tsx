"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  HeartPulse,
  LifeBuoy,
  LogIn,
  LogOut,
  Stethoscope,
  Users,
} from "lucide-react";
import { KasaLogo } from "@/components/layout/KasaLogo";
import { Button } from "@/components/ui/button";
import { useAccountSession } from "@/hooks/useAccountSession";
import { profileOptions } from "@/lib/api/queries";
import { LanguageSwitcher, useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Consult", icon: Stethoscope, match: (p: string) => p === "/" },
  {
    href: "/patients",
    label: "Patients",
    icon: Users,
    match: (p: string) => p.startsWith("/patients"),
  },
  {
    href: "/reference",
    label: "Clinical Hub",
    icon: BookOpen,
    match: (p: string) => p.startsWith("/reference"),
  },
  {
    href: "/portal",
    label: "Portal",
    icon: HeartPulse,
    match: (p: string) => p.startsWith("/portal"),
  },
  {
    href: "/help",
    label: "Help",
    icon: LifeBuoy,
    match: (p: string) => p.startsWith("/help"),
  },
] as const;

export function AppTopNav({
  leftSlot,
  rightSlot,
}: {
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
}) {
  const { tr } = useT();
  const pathname = usePathname();
  const router = useRouter();
  const user = useAccountSession();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const profile = useQuery({ ...profileOptions(), enabled: !!user });
  const name = profile.data?.displayName || user?.email?.split("@")[0] || "";

  const signOut = async () => {
    setBusy(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut();
      router.replace("/auth");
    } finally {
      setBusy(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card/95 px-3 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-2.5">
        {leftSlot}
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <KasaLogo className="size-7 shrink-0" />
          <span className="text-sm font-semibold tracking-tight">KasaDoc</span>
        </Link>
        <nav aria-label={tr("Primary")} className="ml-2 hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((nav) => {
            const active = nav.match(pathname);
            return (
              <Link
                key={nav.href}
                href={nav.href}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <nav.icon className="size-3.5" />
                {tr(nav.label)}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        {rightSlot}
        <LanguageSwitcher />
        {user ? (
          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="sm" className="h-8 gap-1.5 px-2 text-xs">
              <Link href="/account" title={profile.data?.email ?? user.email ?? ""}>
                <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold uppercase text-primary-foreground">
                  {name.slice(0, 1) || "?"}
                </span>
                <span className="hidden max-w-24 truncate sm:inline">{name || tr("Profile")}</span>
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busy}
              onClick={signOut}
              title={tr("Log out")}
              aria-label={tr("Log out")}
              className="size-8 rounded-full text-muted-foreground hover:text-danger-strong"
            >
              <LogOut className="size-3.5" />
            </Button>
          </div>
        ) : (
          <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 rounded-full px-3 text-xs">
            <Link href="/auth">
              <LogIn className="size-3.5" />
              <span className="hidden sm:inline">{tr("Sign in")}</span>
            </Link>
          </Button>
        )}
      </div>
    </header>
  );
}
