"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AccountSessionContext } from "@/hooks/useAccountSession";
import { LanguageProvider } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let active = true;
    let transition = 0;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        sessionStorage.setItem("kasadoc-recovery", "true");
      }
      if (
        event !== "SIGNED_IN" &&
        event !== "SIGNED_OUT" &&
        event !== "USER_UPDATED" &&
        event !== "PASSWORD_RECOVERY"
      ) {
        return;
      }
      transition++;
      if (event === "SIGNED_OUT") {
        void queryClient.cancelQueries();
        queryClient.clear();
      }
      setUser(session?.user ?? null);
      router.refresh();
      if (event !== "SIGNED_OUT") {
        void queryClient.invalidateQueries();
      }
    });

    const initialTransition = transition;
    void supabase.auth.getUser().then(({ data }) => {
      if (active && transition === initialTransition) {
        setUser(data.user);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AccountSessionContext.Provider value={user}>
        <LanguageProvider>{children}</LanguageProvider>
      </AccountSessionContext.Provider>
    </QueryClientProvider>
  );
}
