import { z } from "zod";

export const supportRequestSchema = z.object({
  category: z.enum(["records", "access", "billing", "technical", "other"]),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(4000),
});

export type SupportTopic = "records" | "transfer" | "code" | "auth" | "clinical" | "general";

export function classifySupportTopic(text: string): SupportTopic {
  const s = text.toLowerCase();
  if (/record|history|dossier|historique|nkrataa|abakɔsɛm|portal/.test(s)) return "records";
  if (/transfer|hospital|hôpital|ayaresabea|fhir|export|soma/.test(s)) return "transfer";
  if (/code|2fa|totp|authenticator|kɔd|otp/.test(s)) return "code";
  if (/sign in|login|signup|password|oauth|email|confirm|account|connexion/.test(s)) return "auth";
  if (/disease|symptom|fever|malaria|pain|drug|medicine|dose|allergy|diagnosis|icd/.test(s)) {
    return "clinical";
  }
  return "general";
}
