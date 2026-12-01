import {
  searchClinicalEvidence,
  searchIcd10Codes,
  stripHtmlTags,
  type EvidenceArticle,
  type Icd10Match,
} from "./public-apis";

export interface UniversalDiseaseProfile {
  query: string;
  title: string;
  summary: string | null;
  wikipediaUrl: string | null;
  medlinePlusTitle: string | null;
  medlinePlusSummary: string | null;
  medlinePlusUrl: string | null;
  icd10Codes: Icd10Match[];
  relatedConditions: string[];
  evidence: EvidenceArticle[];
  sources: string[];
}

const STOP_WORDS = new Set([
  "patient",
  "patients",
  "complains",
  "complaining",
  "reports",
  "reported",
  "feels",
  "feeling",
  "since",
  "days",
  "day",
  "weeks",
  "week",
  "months",
  "month",
  "hours",
  "today",
  "yesterday",
  "morning",
  "night",
  "having",
  "started",
  "severe",
  "mild",
  "moderate",
  "chronic",
  "acute",
  "possible",
  "suspected",
  "worried",
  "about",
  "with",
  "from",
  "that",
  "this",
  "there",
  "their",
  "them",
  "have",
  "been",
  "also",
  "very",
  "much",
  "some",
  "taking",
  "temp",
  "spo2",
  "mmhg",
  "weight",
  "tell",
  "what",
  "when",
  "where",
  "which",
  "about",
  "explain",
  "describe",
  "know",
  "help",
  "info",
  "information",
  "please",
  "could",
  "would",
  "should",
  "does",
  "disease",
  "condition",
  "illness",
  "problem",
  "issue",
  "doctor",
  "nurse",
  "mean",
  "means",
]);

/** Extracts likely disease/condition/symptom search terms from free-text patient statements. */
export function extractMedicalQueries(rawText: string, maxQueries = 3): string[] {
  const clean = rawText
    .replace(/\b\d+(\.\d+)?(\/\d+)?\b/g, " ")
    .replace(/[^a-zA-ZÀ-ÿ\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return [];

  const words = clean
    .split(" ")
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w.toLowerCase()));

  if (words.length === 0) return [];
  if (words.length <= 3) return [words.join(" ")];

  const unique: string[] = [];
  for (const w of words) {
    const low = w.toLowerCase();
    if (!unique.some((u) => u.toLowerCase() === low)) {
      unique.push(w);
    }
    if (unique.length >= maxQueries) break;
  }
  return unique;
}

/** Extracts explicitly stated vitals from clinical text without inventing values. */
export function extractVitalsFromText(text: string): Record<string, string> {
  const bp = text.match(/\b(?:bp|blood pressure)\s*[:=]?\s*(\d{2,3}\/\d{2,3})/i)?.[1] ?? "";
  const hr = text.match(/\b(?:hr|heart rate|pulse)\s*[:=]?\s*(\d{2,3})\b/i)?.[1] ?? "";
  const temp = text.match(/\b(?:temp|temperature|t)\s*[:=]?\s*(\d{2}(?:\.\d)?)\s*(?:°?c)?/i)?.[1] ?? "";
  const rr = text.match(/\b(?:rr|respiratory rate|breathing)\s*[:=]?\s*(\d{1,2})\b/i)?.[1] ?? "";
  const spo2 = text.match(/\b(?:spo2|oxygen|o2 sat)\s*[:=]?\s*(\d{2,3})\s*%?/i)?.[1] ?? "";
  const weight = text.match(/\b(?:wt|weight)\s*[:=]?\s*(\d{1,3}(?:\.\d)?)\s*kg/i)?.[1] ?? "";
  return { bp, hr, temp, rr, spo2, weight };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseMedlinePlusXml(xml: string): {
  title: string | null;
  url: string | null;
  summary: string | null;
} {
  const docMatch = xml.match(/<document[^>]*url="([^"]+)"[^>]*>([\s\S]*?)<\/document>/);
  if (!docMatch) return { title: null, url: null, summary: null };

  const url = decodeXmlEntities(docMatch[1] ?? "");
  const inner = docMatch[2] ?? "";
  const titleMatch = inner.match(/<content name="title">([\s\S]*?)<\/content>/);
  const summaryMatch = inner.match(/<content name="FullSummary">([\s\S]*?)<\/content>/);

  const title = titleMatch ? stripHtmlTags(decodeXmlEntities(titleMatch[1] ?? "")) : null;
  const rawSummary = summaryMatch ? stripHtmlTags(decodeXmlEntities(summaryMatch[1] ?? "")) : null;
  const summary =
    rawSummary && rawSummary.length > 520 ? `${rawSummary.slice(0, 520).trimEnd()}…` : rawSummary;

  return { title, url: url || null, summary };
}

async function fetchWikipediaDiseaseSummary(query: string): Promise<{
  title: string | null;
  summary: string | null;
  url: string | null;
}> {
  const searchRes = await fetch(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=3`,
    { signal: AbortSignal.timeout(5500), next: { revalidate: 3600 } },
  );
  if (!searchRes.ok) return { title: null, summary: null, url: null };
  const searchJson = (await searchRes.json()) as {
    query?: { search?: Array<{ title?: string }> };
  };
  const topTitle = searchJson.query?.search?.[0]?.title;
  if (!topTitle) return { title: null, summary: null, url: null };

  const sumRes = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle.replace(/ /g, "_"))}`,
    { signal: AbortSignal.timeout(5500), next: { revalidate: 3600 } },
  );
  if (!sumRes.ok) return { title: topTitle, summary: null, url: null };
  const sumJson = (await sumRes.json()) as {
    title?: string;
    extract?: string;
    content_urls?: { desktop?: { page?: string } };
  };
  const extract = sumJson.extract?.trim() || null;
  return {
    title: sumJson.title ?? topTitle,
    summary: extract && extract.length > 650 ? `${extract.slice(0, 650).trimEnd()}…` : extract,
    url: sumJson.content_urls?.desktop?.page ?? null,
  };
}

export async function lookupUniversalDisease(rawQuery: string): Promise<UniversalDiseaseProfile> {
  const query = rawQuery.trim().slice(0, 100);
  if (!query) {
    return {
      query: "",
      title: "",
      summary: null,
      wikipediaUrl: null,
      medlinePlusTitle: null,
      medlinePlusSummary: null,
      medlinePlusUrl: null,
      icd10Codes: [],
      relatedConditions: [],
      evidence: [],
      sources: [],
    };
  }

  const [condRes, icdRes, medlineRes, wikiRes, evidenceRes] = await Promise.allSettled([
    fetch(
      `https://clinicaltables.nlm.nih.gov/api/conditions/v3/search?terms=${encodeURIComponent(query)}&maxList=6`,
      { signal: AbortSignal.timeout(5500), next: { revalidate: 3600 } },
    ).then((r) => (r.ok ? r.json() : null)),
    searchIcd10Codes(query),
    fetch(
      `https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&term=${encodeURIComponent(query)}&retmax=1`,
      { signal: AbortSignal.timeout(5500), next: { revalidate: 3600 } },
    ).then((r) => (r.ok ? r.text() : "")),
    fetchWikipediaDiseaseSummary(query),
    searchClinicalEvidence(query),
  ]);

  const sources: string[] = [];

  let relatedConditions: string[] = [];
  if (condRes.status === "fulfilled" && Array.isArray(condRes.value)) {
    const rows = (condRes.value[3] as Array<[string]> | undefined) ?? [];
    relatedConditions = rows.map((r) => r[0]).filter(Boolean);
    if (relatedConditions.length > 0) sources.push("NIH ClinicalTables Conditions");
  }

  const icd10Codes = icdRes.status === "fulfilled" ? icdRes.value : [];
  if (icd10Codes.length > 0) sources.push("NIH ICD-10-CM");

  const medline =
    medlineRes.status === "fulfilled" && medlineRes.value
      ? parseMedlinePlusXml(medlineRes.value)
      : { title: null, url: null, summary: null };
  if (medline.summary || medline.title) sources.push("NIH MedlinePlus");

  const wiki =
    wikiRes.status === "fulfilled"
      ? wikiRes.value
      : { title: null, summary: null, url: null };
  if (wiki.summary) sources.push("Wikipedia Medical");

  const evidence = evidenceRes.status === "fulfilled" ? evidenceRes.value : [];
  if (evidence.length > 0) sources.push("Europe PMC / OpenAlex");

  const title = relatedConditions[0] || wiki.title || medline.title || query;

  return {
    query,
    title,
    summary: wiki.summary || medline.summary,
    wikipediaUrl: wiki.url,
    medlinePlusTitle: medline.title,
    medlinePlusSummary: medline.summary,
    medlinePlusUrl: medline.url,
    icd10Codes,
    relatedConditions,
    evidence,
    sources,
  };
}
