import type { Metadata } from "next";
import { AuthPageClient } from "@/components/auth/AuthPageClient";

export const metadata: Metadata = {
  title: "Sign in — KasaDoc",
  description: "Sign in or create your KasaDoc clinician account.",
  openGraph: {
    title: "Sign in — KasaDoc",
    description: "Your KasaDoc clinician account.",
    type: "website",
  },
  twitter: {
    card: "summary",
  },
};

export default function AuthPage() {
  return <AuthPageClient />;
}
