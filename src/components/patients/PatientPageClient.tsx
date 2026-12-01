"use client";

import { PatientWorkspace } from "./PatientWorkspace";

export function PatientPageClient({ patientId }: { patientId: string }) {
  return <PatientWorkspace key={patientId} patientId={patientId} />;
}
