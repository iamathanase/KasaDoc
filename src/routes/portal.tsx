import { createFileRoute } from "@tanstack/react-router";
import { PatientPortal } from "@/components/portal/PatientPortal";
export const Route = createFileRoute("/portal")({ ssr: false, head: () => ({ meta: [{ title: "Patient portal — KasaDoc" }, { name: "description", content: "Patients sign in with a password and 6-digit code to view their visit history." }, { property: "og:title", content: "Patient portal — KasaDoc" }, { property: "og:description", content: "Secure access to your KasaDoc visit history." }] }), component: PatientPortal });
