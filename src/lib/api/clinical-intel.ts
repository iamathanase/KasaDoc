"use client";

import type { UniversalDiseaseProfile } from "@/lib/clinical/disease-intel";
import type {
  DrugMonograph,
  EvidenceArticle,
  Icd10Match,
  PublicHealthSnapshot,
} from "@/lib/clinical/public-apis";

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || "Clinical reference request failed.");
  }
  return data;
}

export function fetchDrugMonograph(drug: string) {
  return fetchJson<DrugMonograph>(`/api/clinical-intel/drug?q=${encodeURIComponent(drug)}`);
}

export function fetchIcd10Matches(query: string) {
  return fetchJson<{ results: Icd10Match[] }>(
    `/api/clinical-intel/icd10?q=${encodeURIComponent(query)}`,
  );
}

export function fetchClinicalEvidence(query: string) {
  return fetchJson<{ articles: EvidenceArticle[] }>(
    `/api/clinical-intel/evidence?q=${encodeURIComponent(query)}`,
  );
}

export function fetchDiseaseKnowledge(query: string, mode: "direct" | "extract" = "direct") {
  return fetchJson<{
    query: string;
    extractedTerms: string[];
    profiles: UniversalDiseaseProfile[];
  }>(`/api/clinical-intel/disease?q=${encodeURIComponent(query)}&mode=${mode}`);
}

export function fetchPublicHealth(country = "Ghana") {
  return fetchJson<PublicHealthSnapshot>(
    `/api/clinical-intel/public-health?country=${encodeURIComponent(country)}`,
  );
}

export function translateInstruction(text: string, from: "en" | "fr" = "en", to: "en" | "fr" = "fr") {
  return fetchJson<{ translatedText: string; match: number }>("/api/clinical-intel/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, from, to }),
  });
}
