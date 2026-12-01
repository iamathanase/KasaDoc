import type { Metadata } from "next";
import { PatientsListClient } from "@/components/patients/PatientsListClient";

export const metadata: Metadata = {
  title: "Private patients — KasaDoc",
  description: "Your private KasaDoc patient directory and saved visit history.",
  openGraph: {
    title: "Private patients — KasaDoc",
    description: "Private patient records and clinician-reviewed visit history.",
    type: "website",
  },
  twitter: {
    card: "summary",
  },
};

export default function PatientsPage() {
  return <PatientsListClient />;
}
