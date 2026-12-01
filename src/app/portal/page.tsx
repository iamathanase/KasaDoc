import type { Metadata } from "next";
import { PatientPortal } from "@/components/portal/PatientPortal";

export const metadata: Metadata = {
  title: "Patient portal — KasaDoc",
  description: "Patients sign in with a password and 6-digit code to view their visit history.",
  openGraph: {
    title: "Patient portal — KasaDoc",
    description: "Secure access to your KasaDoc visit history.",
    type: "website",
  },
};

export default function PortalPage() {
  return <PatientPortal />;
}
