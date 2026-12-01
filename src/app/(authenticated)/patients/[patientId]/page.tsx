import type { Metadata } from "next";
import { PatientPageClient } from "@/components/patients/PatientPageClient";

export const metadata: Metadata = {
  title: "Patient visit history — KasaDoc",
  description:
    "Private patient statements, reviewed notes and hospital-transfer records in KasaDoc.",
  openGraph: {
    title: "Patient visit history — KasaDoc",
    description: "Private visit history and clinician-reviewed notes.",
    type: "website",
  },
  twitter: {
    card: "summary",
  },
};

export default async function PatientDetailPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const { patientId } = await params;
  return <PatientPageClient patientId={patientId} />;
}
