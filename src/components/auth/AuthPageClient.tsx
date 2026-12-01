"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { useAccountSession } from "@/hooks/useAccountSession";

export function AuthPageClient() {
  const user = useAccountSession();
  const router = useRouter();

  useEffect(() => {
    if (user) {
      router.replace("/account");
    }
  }, [user, router]);

  return <AuthForm />;
}
