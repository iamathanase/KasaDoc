import { z } from "zod";
import { apiFetch } from "./client";

export const supportRequestSchema = z.object({
  category: z.enum(["records", "access", "billing", "technical", "other"]),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(4000),
});

export type PortalRecord = {
  id: string;
  name: string;
  visits: {
    id: string;
    patient_id: string;
    statements: string;
    note: string;
    ai_assisted: boolean;
    created_at: string;
  }[];
};

export type SupportRequestItem = {
  id: string;
  category: string;
  subject: string;
  status: string;
  created_at: string;
};

export function getMyHealthRecords() {
  return apiFetch<{ records: PortalRecord[] }>("/api/portal/records", { method: "GET" });
}

export function listMyRequests() {
  return apiFetch<SupportRequestItem[]>("/api/portal/requests", { method: "GET" });
}

export function submitRequest(data: z.infer<typeof supportRequestSchema>) {
  return apiFetch<{ id: string }>("/api/portal/requests", {
    method: "POST",
    body: JSON.stringify(data),
  });
}
