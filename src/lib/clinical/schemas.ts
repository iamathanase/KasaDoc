import { z } from "zod";

export const patientSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.union([z.literal(""), z.string().trim().email().max(254)]),
  transferConsent: z.boolean(),
  portalAccess: z.boolean().default(false),
});
export const patientIdSchema = z.object({ patientId: z.string().uuid() });
export const VITAL_KEYS = ["bp", "hr", "temp", "rr", "spo2", "weight"] as const;
export const VITAL_LABELS: Record<(typeof VITAL_KEYS)[number], string> = { bp: "Blood pressure (mmHg)", hr: "Heart rate (/min)", temp: "Temperature (°C)", rr: "Breathing rate (/min)", spo2: "Oxygen (SpO₂ %)", weight: "Weight (kg)" };
export const vitalsSchema = z.object(Object.fromEntries(VITAL_KEYS.map((k) => [k, z.string().trim().max(20).default("")])) as Record<(typeof VITAL_KEYS)[number], z.ZodDefault<z.ZodString>>);
export const diagnosisSchema = z.object({ code: z.string().trim().regex(/^[A-Z][0-9]{2}(\.[0-9A-Z]{1,4})?$/), label: z.string().trim().min(1).max(160) });
export const visitSchema = patientIdSchema.extend({
  statements: z.string().trim().min(1).max(20000),
  note: z.string().trim().min(1).max(30000),
  aiAssisted: z.boolean(),
  reviewed: z.literal(true),
  vitals: vitalsSchema.default(() => vitalsSchema.parse({})),
  diagnoses: z.array(diagnosisSchema).max(10).default([]),
  prescriptions: z.array(z.string().max(60)).max(10).default([]),
});
export const safetySchema = patientIdSchema.extend({
  weightKg: z.number().min(0.5).max(400).nullable(),
  allergyGroups: z.array(z.string().max(40)).max(20),
  currentMedIds: z.array(z.string().max(60)).max(30),
});
export type SoapDraft = { subjective: string; objective: string; assessment: string; plan: string };
export const SOAP_HEADINGS: [keyof SoapDraft, string][] = [["subjective", "Subjective"], ["objective", "Objective"], ["assessment", "Assessment"], ["plan", "Plan"]];
export function composeNote(soap: SoapDraft) {
  return SOAP_HEADINGS.map(([k, h]) => `${h.toUpperCase()}\n${soap[k].trim() || "Not documented"}`).join("\n\n");
}
export function minutesWaiting(checkedInAt: string, now = Date.now()) { return Math.max(0, Math.floor((now - new Date(checkedInAt).getTime()) / 60000)); }
export const aiDraftSchema = patientIdSchema.extend({
  statements: z.string().trim().min(1).max(20000),
  syntheticOnly: z.literal(true),
});
export const HISTORY_PAGE_SIZE = 20;
export type HistoryEntry = { statements: string; note: string; created_at: string };
export function buildClinicalContext(statements: string, history: HistoryEntry[]) {
  // Deliberately exclude patient names, emails, IDs and visit timestamps.
  return JSON.stringify({
    previousVisits: [...history].reverse().map((v) => ({ patientStatements: v.statements, clinicianNote: v.note })),
    currentPatientStatements: statements,
  });
}
export function formatTransfer(name: string, visits: HistoryEntry[]) {
  return `KasaDoc — patient visit history\nPatient: ${name}\nRecords: ${visits.length}\nClinician-reviewed notes; not a prescription.\n\n` + visits.map((v) => `${v.created_at}\nPATIENT STATEMENTS\n${v.statements}\n\nCLINICIAN NOTE\n${v.note}`).join("\n\n----------------------------------------\n\n");
}
/** Builds an HL7 FHIR R4 document bundle so hospital systems can import the history. */
export function buildFhirBundle(patient: { id: string; name: string; email: string }, visits: HistoryEntry[]) {
  const patientRef = `urn:uuid:${patient.id}`;
  return {
    resourceType: "Bundle", type: "collection", timestamp: new Date().toISOString(),
    entry: [
      { fullUrl: patientRef, resource: { resourceType: "Patient", id: patient.id, name: [{ text: patient.name }], ...(patient.email ? { telecom: [{ system: "email", value: patient.email }] } : {}) } },
      ...visits.map((v, i) => ({ fullUrl: `urn:kasadoc:visit:${i + 1}`, resource: { resourceType: "DocumentReference", status: "current", docStatus: "final", subject: { reference: patientRef }, date: v.created_at, description: "Clinician-reviewed visit note", content: [{ attachment: { contentType: "text/plain", title: "Patient statements and reviewed note", data: toBase64(`PATIENT STATEMENTS\n${v.statements}\n\nCLINICIAN NOTE\n${v.note}`) } }] } })),
    ],
  };
}
function toBase64(text: string) {
  const bytes = new TextEncoder().encode(text); let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
