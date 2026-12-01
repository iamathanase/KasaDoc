import { createFileRoute } from "@tanstack/react-router";
import { patientOptions, historyOptions } from "@/lib/clinical.queries";
import { PatientWorkspace } from "@/components/kasadoc/PatientWorkspace";
export const Route = createFileRoute("/_authenticated/patients/$patientId")({
  loader: async ({ params, context }) => { await Promise.all([context.queryClient.ensureQueryData(patientOptions(params.patientId)), context.queryClient.ensureQueryData(historyOptions(params.patientId))]); },
  head: () => ({ meta: [{ title: "Patient visit history — KasaDoc" }, { name: "description", content: "Private patient statements, reviewed notes and hospital-transfer records in KasaDoc." }, { property: "og:title", content: "Patient visit history — KasaDoc" }, { property: "og:description", content: "Private visit history and clinician-reviewed notes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PatientPage,
});
function PatientPage() { const { patientId } = Route.useParams(); return <PatientWorkspace key={patientId} patientId={patientId} />; }