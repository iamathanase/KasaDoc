import { useT } from "@/lib/i18n";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartPulse, LifeBuoy, LogIn, LogOut, Users } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAccountSession } from "@/routes/__root";
import { getProfile } from "@/lib/profile.functions";

const item = "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

/** Clear, labelled bottom navigation with the signed-in profile and sign-out. */
export function AppBottomNav() {
  const { tr } = useT();
  const user = useAccountSession(); const queryClient = useQueryClient(); const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const profile = useQuery({ queryKey: ["clinician-profile"], queryFn: () => getProfile(), enabled: !!user });
  const name = profile.data?.displayName || user?.email?.split("@")[0] || "";
  const signOut = async () => {
    setBusy(true);
    try { await queryClient.cancelQueries(); queryClient.clear(); await supabase.auth.signOut(); await navigate({ to: "/auth", replace: true }); } finally { setBusy(false); }
  };
  return <nav aria-label={tr("Main")} className="app-bottom-nav fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(8px,env(safe-area-inset-bottom))]">
    <div className="nav-pill mx-auto flex max-w-xl items-stretch gap-1 rounded-[28px] border border-border p-1.5">
      <Link to="/patients" className={item}><Users className="size-5" />{tr("Patients")}</Link>
      <Link to="/portal" className={item}><HeartPulse className="size-5" />{tr("Portal")}</Link>
      <Link to="/help" className={item}><LifeBuoy className="size-5" />{tr("Help")}</Link>
      {user ? <>
        <Link to="/account" className={item} title={profile.data?.email ?? user.email ?? ""}><span className="grid size-6 place-items-center rounded-full bg-primary text-[11px] font-bold uppercase text-primary-foreground">{name.slice(0, 1) || "?"}</span><span className="max-w-full truncate">{name || tr("Profile")}</span></Link>
        <button type="button" disabled={busy} onClick={signOut} className={`${item} hover:text-danger-strong`}><LogOut className="size-5" />{busy ? tr("Signing out\u2026") : tr("Log out")}</button>
      </> : <Link to="/auth" className={item}><LogIn className="size-5" />{tr("Sign in")}</Link>}
    </div>
  </nav>;
}
