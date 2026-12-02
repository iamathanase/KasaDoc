import { NextResponse } from "next/server";

export async function GET() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const probe = async (url: string, headers?: Record<string, string>) => {
    const start = Date.now();
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(4500) });
      return { ok: r.ok, status: r.status, latencyMs: Date.now() - start };
    } catch {
      return { ok: false, status: 0, latencyMs: Date.now() - start };
    }
  };

  const [supabase, rxnorm, icd10, openfda, literature] = await Promise.all([
    supabaseUrl && supabaseKey
      ? probe(`${supabaseUrl.replace(/\/+$/, "")}/auth/v1/settings`, { apikey: supabaseKey })
      : Promise.resolve({ ok: false, status: 0, latencyMs: 0 }),
    probe("https://rxnav.nlm.nih.gov/REST/version.json"),
    probe("https://clinicaltables.nlm.nih.gov/api/icd10cm/v3/search?terms=malaria&maxList=1"),
    probe("https://api.fda.gov/drug/label.json?limit=1"),
    probe("https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=malaria&pageSize=1&format=json"),
  ]);

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    services: [
      { id: "supabase", name: "Supabase Auth & Records", ...supabase },
      { id: "rxnorm", name: "NIH RxNorm Pharmacology", ...rxnorm },
      { id: "icd10", name: "NIH ClinicalTables ICD-10-CM", ...icd10 },
      { id: "openfda", name: "openFDA Labels & Recalls", ...openfda },
      { id: "literature", name: "Europe PMC / OpenAlex Research", ...literature },
      {
        id: "openai",
        name: "OpenAI Clinical Engine",
        ok: Boolean(process.env.OPENAI_API_KEY),
        status: process.env.OPENAI_API_KEY ? 200 : 0,
        latencyMs: 0,
      },
      {
        id: "gemini",
        name: "Gemini Clinical Failover",
        ok: Boolean(process.env.GEMINI_API_KEY),
        status: process.env.GEMINI_API_KEY ? 200 : 0,
        latencyMs: 0,
      },
    ],
  });
}
