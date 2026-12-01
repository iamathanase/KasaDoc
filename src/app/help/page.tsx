import type { Metadata } from "next";
import { HelpCenterClient } from "@/components/help/HelpCenterClient";

export const metadata: Metadata = {
  title: "Help center — KasaDoc",
  description: "Answers, support requests and WhatsApp help for KasaDoc patients and clinicians.",
  openGraph: {
    title: "Help center — KasaDoc",
    description: "Get help with KasaDoc.",
    type: "website",
  },
};

export default function HelpPage() {
  return <HelpCenterClient />;
}
