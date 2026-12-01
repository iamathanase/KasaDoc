import { apiFetch } from "./client";
import type { z } from "zod";
import type {
  aiDraftSchema,
  patientSchema,
  safetySchema,
  visitSchema,
} from "@/lib/clinical/schemas";

export type PatientListItem = {
  id: string;
  name: string;
  email: string;
  created_at: string;
};

export type PatientDetail = {
  id: string;
  name: string;
  email: string;
  transfer_consent: boolean;
  portal_access: boolean;
  created_at: string;
  weight_kg: number | null;
  allergy_classes: string[];
  current_med_ids: string[];
};

export type VisitRecord = {
  id: string;
  statements: string;
  note: string;
  ai_assisted: boolean;
  created_at: string;
  vitals: unknown;
  diagnoses: unknown;
  prescriptions: unknown;
};

export type QueueEntry = {
  id: string;
  patientId: string;
  name: string;
  status: "waiting" | "in_consult" | "done";
  reason: string;
  checkedInAt: string;
  startedAt: string | null;
  finishedAt: string | null;
};

export function listPatients(search = "", page = 0) {
  const params = new URLSearchParams({ search, page: String(page) });
  return apiFetch<{ patients: PatientListItem[]; count: number }>(
    `/api/patients?${params.toString()}`,
    {
      method: "GET",
    },
  );
}

export function createPatient(data: z.infer<typeof patientSchema>) {
  return apiFetch<{ id: string }>("/api/patients", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getPatient(patientId: string) {
  return apiFetch<PatientDetail>(`/api/patients/${encodeURIComponent(patientId)}`, {
    method: "GET",
  });
}

export function updatePatient(patientId: string, data: z.infer<typeof patientSchema>) {
  return apiFetch<{ id: string }>(`/api/patients/${encodeURIComponent(patientId)}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function getVisitHistory(patientId: string, page = 0) {
  const params = new URLSearchParams({ page: String(page) });
  return apiFetch<{ visits: VisitRecord[]; count: number }>(
    `/api/patients/${encodeURIComponent(patientId)}/visits?${params.toString()}`,
    { method: "GET" },
  );
}

export function saveVisit(data: z.infer<typeof visitSchema>) {
  return apiFetch<{ id: string }>(`/api/patients/${encodeURIComponent(data.patientId)}/visits`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateSafety(data: z.infer<typeof safetySchema>) {
  return apiFetch<{ ok: true }>(`/api/patients/${encodeURIComponent(data.patientId)}/safety`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function listQueue() {
  return apiFetch<QueueEntry[]>("/api/queue", { method: "GET" });
}

export function checkInPatient(patientId: string, reason = "") {
  return apiFetch<{ id: string }>("/api/queue", {
    method: "POST",
    body: JSON.stringify({ patientId, reason }),
  });
}

export function setQueueStatus(id: string, status: "waiting" | "in_consult" | "done") {
  return apiFetch<{ ok: true }>("/api/queue", {
    method: "PATCH",
    body: JSON.stringify({ id, status }),
  });
}

export function draftClinicalNote(data: z.infer<typeof aiDraftSchema>) {
  return apiFetch<{
    soap: { subjective: string; objective: string; assessment: string; plan: string };
    vitals: Record<string, string>;
    diagnoses: { code: string; label: string }[];
    historyUsed: number;
    historyTotal: number;
  }>(`/api/patients/${encodeURIComponent(data.patientId)}/draft`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function prepareTransfer(patientId: string) {
  return apiFetch<{ text: string; fhir: string; count: number }>(
    `/api/patients/${encodeURIComponent(patientId)}/transfer`,
    { method: "POST" },
  );
}

export function transcribeVisitAudio(patientId: string, form: FormData) {
  return apiFetch<{ text: string }>(`/api/patients/${encodeURIComponent(patientId)}/transcribe`, {
    method: "POST",
    body: form,
  });
}

export function seedDemoData() {
  return apiFetch<{ added: number }>("/api/patients/seed", {
    method: "POST",
  });
}
