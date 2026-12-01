import type { Metadata } from "next";
import { AccountClient } from "@/components/auth/AccountClient";

export const metadata: Metadata = {
  title: "Your account — KasaDoc",
  description: "Manage your private KasaDoc clinician profile.",
  openGraph: {
    title: "Your account — KasaDoc",
    description: "Manage your KasaDoc profile.",
    type: "website",
  },
  twitter: {
    card: "summary",
  },
};

export default function AccountPage() {
  return <AccountClient />;
}
