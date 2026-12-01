import type { Metadata } from "next";
import { ResetPasswordClient } from "@/components/auth/ResetPasswordClient";

export const metadata: Metadata = {
  title: "Reset password — KasaDoc",
  description: "Securely reset your KasaDoc account password.",
  openGraph: {
    title: "Reset password — KasaDoc",
    description: "Reset your KasaDoc password.",
    type: "website",
  },
  twitter: {
    card: "summary",
  },
};

export default function ResetPasswordPage() {
  return <ResetPasswordClient />;
}
