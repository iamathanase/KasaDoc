// Pure clinical reference helpers & live public API clients (no patient PII is ever sent).

const INTERNATIONAL_TO_US_DRUG_NAME: Record<string, string> = {
  paracetamol: "acetaminophen",
  "paracetamol syrup": "acetaminophen",
  salbutamol: "albuterol",
  "salbutamol inhaler": "albuterol",
  "co-trimoxazole": "sulfamethoxazole trimethoprim",
  "artemether-lumefantrine": "artemether lumefantrine",
  "artemether–lumefantrine": "artemether lumefantrine",
  "oral rehydration salts": "oral rehydration",
};

export function normalizeDrugQuery(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, " ");
  return INTERNATIONAL_TO_US_DRUG_NAME[cleaned] ?? raw.trim();
}

export function stripHtmlTags(input: string): string {
  return input.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

export interface DrugMonograph {
  query: string;
  normalizedQuery: string;
  rxcui: string | null;
  rxName: string | null;
  strengthsAndForms: string[];
  indications: string | null;
  warnings: string | null;
  boxedWarning: string | null;
  contraindications: string | null;
  interactions: string | null;
  dosage: string | null;
  recalls: Array<{
    recallNumber: string;
    reason: string;
    classification: string;
    date: string;
    firm: string;
  }>;
  dailymedLabels: Array<{
    setId: string;
    title: string;
    publishedDate: string;
    url: string;
  }>;
  sources: string[];
}

export interface Icd10Match {
  code: string;
  label: string;
  medlinePlusUrl: string;
}

export interface EvidenceArticle {
  id: string;
  title: string;
  journal: string;
  year: string;
  authors: string;
  citedByCount: number;
  isOpenAccess: boolean;
  url: string;
}

export interface PublicHealthSnapshot {
  country: string;
  cases: number | null;
  recovered: number | null;
  population: number | null;
  updatedAt: string | null;
  recentDrugRecalls: Array<{
    recallNumber: string;
    product: string;
    reason: string;
    classification: string;
    date: string;
  }>;
}

function firstSnippet(arr: unknown, maxLen = 600): string | null {
  if (!Array.isArray(arr) || typeof arr[0] !== "string") return null;
  const text = arr[0].replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > maxLen ? `${text.slice(0, maxLen).trimEnd()}…` : text;
}

export async function lookupDrugMonograph(rawQuery: string): Promise<DrugMonograph> {
  const query = rawQuery.trim().slice(0, 80);
  const normalizedQuery = normalizeDrugQuery(query);
  const primaryWord = normalizedQuery.split(/\s+/)[0] || normalizedQuery;

  const [rxNormRes, rxTermsRes, fdaLabelRes, fdaRecallRes, dailyMedRes] = await Promise.allSettled([
    fetch(
      `https://rxnav.nlm.nih.gov/REST/approximateTerm.json?term=${encodeURIComponent(normalizedQuery)}&maxEntries=3`,
      { signal: AbortSignal.timeout(6000), next: { revalidate: 3600 } },
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search?terms=${encodeURIComponent(primaryWord)}&ef=STRENGTHS_AND_FORMS,RXCUIS&maxList=5`,
      { signal: AbortSignal.timeout(6000), next: { revalidate: 3600 } },
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://api.fda.gov/drug/label.json?search=openfda.generic_name:"${encodeURIComponent(primaryWord)}"&limit=1`,
      { signal: AbortSignal.timeout(6000), next: { revalidate: 3600 } },
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://api.fda.gov/drug/enforcement.json?search=product_description:"${encodeURIComponent(primaryWord)}"&sort=report_date:desc&limit=3`,
      { signal: AbortSignal.timeout(6000), next: { revalidate: 1800 } },
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json?drug_name=${encodeURIComponent(primaryWord)}&pagesize=3`,
      { signal: AbortSignal.timeout(6000), next: { revalidate: 3600 } },
    ).then((r) => (r.ok ? r.json() : null)),
  ]);

  const sources: string[] = [];

  let rxcui: string | null = null;
  let rxName: string | null = null;
  if (rxNormRes.status === "fulfilled" && rxNormRes.value?.approximateGroup?.candidate?.length) {
    const first = rxNormRes.value.approximateGroup.candidate[0] as {
      rxcui?: string;
      name?: string;
    };
    rxcui = first.rxcui ?? null;
    rxName = first.name ?? null;
    sources.push("NIH RxNorm");
  }

  let strengthsAndForms: string[] = [];
  if (rxTermsRes.status === "fulfilled" && Array.isArray(rxTermsRes.value)) {
    const extra = rxTermsRes.value[2] as { STRENGTHS_AND_FORMS?: string[][] } | undefined;
    const flat = (extra?.STRENGTHS_AND_FORMS ?? []).flat().filter(Boolean);
    strengthsAndForms = Array.from(new Set(flat)).slice(0, 10);
    if (strengthsAndForms.length > 0) sources.push("NIH RxTerms");
  }

  let indications: string | null = null;
  let warnings: string | null = null;
  let boxedWarning: string | null = null;
  let contraindications: string | null = null;
  let interactions: string | null = null;
  let dosage: string | null = null;

  if (fdaLabelRes.status === "fulfilled" && fdaLabelRes.value?.results?.[0]) {
    const label = fdaLabelRes.value.results[0] as Record<string, unknown>;
    indications = firstSnippet(label.indications_and_usage);
    warnings = firstSnippet(label.warnings_and_cautions ?? label.warnings);
    boxedWarning = firstSnippet(label.boxed_warning);
    contraindications = firstSnippet(label.contraindications ?? label.do_not_use);
    interactions = firstSnippet(label.drug_interactions ?? label.ask_doctor_or_pharmacist);
    dosage = firstSnippet(label.dosage_and_administration);
    sources.push("openFDA Label");
  }

  const recalls: DrugMonograph["recalls"] = [];
  if (fdaRecallRes.status === "fulfilled" && Array.isArray(fdaRecallRes.value?.results)) {
    for (const r of fdaRecallRes.value.results as Array<Record<string, string>>) {
      recalls.push({
        recallNumber: r.recall_number ?? "N/A",
        reason: (r.reason_for_recall ?? "Recall notice").slice(0, 220),
        classification: r.classification ?? "",
        date: r.recall_initiation_date ?? r.report_date ?? "",
        firm: r.recalling_firm ?? "",
      });
    }
    if (recalls.length > 0) sources.push("openFDA Recalls");
  }

  const dailymedLabels: DrugMonograph["dailymedLabels"] = [];
  if (dailyMedRes.status === "fulfilled" && Array.isArray(dailyMedRes.value?.data)) {
    for (const d of dailyMedRes.value.data as Array<{
      setid?: string;
      title?: string;
      published_date?: string;
    }>) {
      if (!d.setid || !d.title) continue;
      dailymedLabels.push({
        setId: d.setid,
        title: d.title,
        publishedDate: d.published_date ?? "",
        url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${encodeURIComponent(d.setid)}`,
      });
    }
    if (dailymedLabels.length > 0) sources.push("NIH DailyMed");
  }

  return {
    query,
    normalizedQuery,
    rxcui,
    rxName,
    strengthsAndForms,
    indications,
    warnings,
    boxedWarning,
    contraindications,
    interactions,
    dosage,
    recalls,
    dailymedLabels,
    sources,
  };
}

export async function searchIcd10Codes(rawQuery: string): Promise<Icd10Match[]> {
  const terms = rawQuery.trim().slice(0, 80);
  if (!terms) return [];
  const res = await fetch(
    `https://clinicaltables.nlm.nih.gov/api/icd10cm/v3/search?sf=code,name&terms=${encodeURIComponent(terms)}&maxList=8`,
    { signal: AbortSignal.timeout(6000), next: { revalidate: 3600 } },
  );
  if (!res.ok) throw new Error("ICD-10 lookup service is temporarily unavailable.");
  const payload = (await res.json()) as [number, string[], null, Array<[string, string]>];
  const rows = payload[3] ?? [];
  return rows.map(([code, label]) => ({
    code,
    label,
    medlinePlusUrl: `https://connect.medlineplus.gov/service?mainSearchCriteria.v.cs=2.16.840.1.113883.6.90&mainSearchCriteria.v.c=${encodeURIComponent(code)}`,
  }));
}

export async function searchClinicalEvidence(rawQuery: string): Promise<EvidenceArticle[]> {
  const q = rawQuery.trim().slice(0, 120);
  if (!q) return [];

  try {
    const res = await fetch(
      `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&format=json&pageSize=5`,
      { signal: AbortSignal.timeout(6500), next: { revalidate: 3600 } },
    );
    if (res.ok) {
      const payload = (await res.json()) as {
        resultList?: {
          result?: Array<{
            id?: string;
            pmid?: string;
            pmcid?: string;
            doi?: string;
            title?: string;
            journalTitle?: string;
            pubYear?: string;
            authorString?: string;
            citedByCount?: number;
            isOpenAccess?: string;
          }>;
        };
      };
      const mapped = (payload.resultList?.result ?? [])
        .filter((item) => item.title)
        .map((item, index) => {
          const id = item.pmid || item.pmcid || item.id || String(index);
          const url = item.pmcid
            ? `https://europepmc.org/article/PMC/${item.pmcid.replace(/^PMC/, "")}`
            : item.pmid
              ? `https://europepmc.org/article/MED/${item.pmid}`
              : item.doi
                ? `https://doi.org/${item.doi}`
                : `https://europepmc.org/search?query=${encodeURIComponent(q)}`;
          return {
            id,
            title: stripHtmlTags(item.title ?? ""),
            journal: item.journalTitle ?? "Europe PMC",
            year: item.pubYear ?? "",
            authors: item.authorString ?? "",
            citedByCount: Number(item.citedByCount ?? 0),
            isOpenAccess: item.isOpenAccess === "Y",
            url,
          };
        });
      if (mapped.length > 0) return mapped;
    }
  } catch {
    /* Fall back to OpenAlex if Europe PMC is slow or unreachable */
  }

  const oaRes = await fetch(
    `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=5`,
    { signal: AbortSignal.timeout(7000), next: { revalidate: 3600 } },
  );
  if (!oaRes.ok) throw new Error("Clinical literature search is temporarily unavailable.");
  const oa = (await oaRes.json()) as {
    results?: Array<{
      id?: string;
      title?: string;
      publication_year?: number;
      cited_by_count?: number;
      doi?: string;
      open_access?: { is_oa?: boolean; oa_url?: string };
      primary_location?: {
        landing_page_url?: string;
        source?: { display_name?: string };
      };
    }>;
  };
  return (oa.results ?? [])
    .filter((w) => w.title)
    .map((w, index) => ({
      id: w.id ?? String(index),
      title: stripHtmlTags(w.title ?? ""),
      journal: w.primary_location?.source?.display_name ?? "OpenAlex",
      year: w.publication_year ? String(w.publication_year) : "",
      authors: "",
      citedByCount: Number(w.cited_by_count ?? 0),
      isOpenAccess: Boolean(w.open_access?.is_oa),
      url:
        w.open_access?.oa_url ||
        w.primary_location?.landing_page_url ||
        w.doi ||
        `https://openalex.org/works?search=${encodeURIComponent(q)}`,
    }));
}

export async function fetchPublicHealthSnapshot(country = "Ghana"): Promise<PublicHealthSnapshot> {
  const [diseaseRes, recallsRes] = await Promise.allSettled([
    fetch(`https://disease.sh/v3/covid-19/countries/${encodeURIComponent(country)}`, {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 1800 },
    }).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://api.fda.gov/drug/enforcement.json?sort=report_date:desc&limit=5`,
      { signal: AbortSignal.timeout(6000), next: { revalidate: 1800 } },
    ).then((r) => (r.ok ? r.json() : null)),
  ]);

  const disease = diseaseRes.status === "fulfilled" ? diseaseRes.value : null;
  const recentDrugRecalls: PublicHealthSnapshot["recentDrugRecalls"] = [];

  if (recallsRes.status === "fulfilled" && Array.isArray(recallsRes.value?.results)) {
    for (const r of recallsRes.value.results as Array<Record<string, string>>) {
      recentDrugRecalls.push({
        recallNumber: r.recall_number ?? "N/A",
        product: (r.product_description ?? "Pharmaceutical product").slice(0, 120),
        reason: (r.reason_for_recall ?? "").slice(0, 180),
        classification: r.classification ?? "",
        date: r.recall_initiation_date ?? r.report_date ?? "",
      });
    }
  }

  return {
    country: disease?.country ?? country,
    cases: typeof disease?.cases === "number" ? disease.cases : null,
    recovered: typeof disease?.recovered === "number" ? disease.recovered : null,
    population: typeof disease?.population === "number" ? disease.population : null,
    updatedAt: typeof disease?.updated === "number" ? new Date(disease.updated).toISOString() : null,
    recentDrugRecalls,
  };
}

export async function translateMedicalInstruction(
  text: string,
  from: "en" | "fr",
  to: "en" | "fr",
): Promise<{ translatedText: string; match: number }> {
  const clean = text.trim().slice(0, 500);
  if (!clean) return { translatedText: "", match: 1 };
  const res = await fetch(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${from}|${to}`,
    { signal: AbortSignal.timeout(6000) },
  );
  if (!res.ok) throw new Error("Translation service is temporarily unavailable.");
  const payload = (await res.json()) as {
    responseData?: { translatedText?: string; match?: number };
    responseStatus?: number;
  };
  if (payload.responseStatus !== 200 || !payload.responseData?.translatedText) {
    throw new Error("Could not translate this text right now.");
  }
  return {
    translatedText: payload.responseData.translatedText,
    match: Number(payload.responseData.match ?? 0),
  };
}
