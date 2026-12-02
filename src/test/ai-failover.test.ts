import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/clinical/disease-intel", async (importOriginal) => {
  const mod = await importOriginal<typeof import("@/lib/clinical/disease-intel")>();
  return {
    ...mod,
    lookupUniversalDisease: vi.fn(async () => ({
      query: "malaria",
      title: "Malaria",
      summary: "Vector-borne parasitic infection.",
      icd10Codes: [{ code: "B54", label: "Unspecified malaria" }],
      relatedConditions: ["Malaria"],
      evidence: [],
      sources: ["NIH ICD-10-CM"],
    })),
  };
});

import { generateSoapDraft, transcribeAudioFile } from "@/lib/ai/openai";

describe("OpenAI <-> Gemini failover", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("fails over from OpenAI 429 to Gemini for SOAP drafting", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    vi.stubEnv("GEMINI_API_KEY", "gem-test");

    const fetchMock = vi.fn(async (url: string | URL) => {
      const target = String(url);
      if (target.includes("api.openai.com")) {
        return new Response("quota exceeded", { status: 429 });
      }
      if (target.includes("generativelanguage.googleapis.com")) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        subjective: "Fever for 2 days.",
                        objective: "Temp 38.6",
                        assessment: "Possible malaria (requires clinician review)",
                        plan: "RDT malaria test and follow-up.",
                        vitals: { bp: "", hr: "", temp: "38.6", rr: "", spo2: "", weight: "" },
                        diagnoses: [{ code: "B54", label: "Malaria (possibility)" }],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const draft = await generateSoapDraft("Fever for 2 days, temp 38.6 C", []);
    expect(draft.soap.assessment).toContain("malaria");
    expect(draft.vitals.temp).toBe("38.6");
    expect(draft.diagnoses[0]?.code).toBe("B54");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails over from OpenAI 429 to Gemini for audio transcription", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    vi.stubEnv("GEMINI_API_KEY", "gem-test");

    const fetchMock = vi.fn(async (url: string | URL) => {
      const target = String(url);
      if (target.includes("api.openai.com")) {
        return new Response("quota exceeded", { status: 429 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: "Patient reports headache and chills since yesterday." }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const blob = new Blob(["audio-bytes"], { type: "audio/webm" });
    const result = await transcribeAudioFile(blob, "en");
    expect(result.text).toBe("Patient: Patient reports headache and chills since yesterday.");
    expect(result.turns[0]?.speaker).toBe("patient");
    expect(result.provider).toBe("gemini");
  });

  it("translates Twi speech from OpenAI transcription into speaker-labelled written English for the doctor", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");

    const fetchMock = vi.fn(async (url: string | URL) => {
      const target = String(url);
      if (target.includes("/v1/audio/transcriptions")) {
        return new Response(JSON.stringify({ text: "Doctor asks how they feel. Me ti ye me ya." }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (target.includes("/v1/chat/completions")) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    turns: [
                      { speaker: "clinician", text: "How are you feeling today?" },
                      { speaker: "patient", text: "I have a headache." },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const blob = new Blob(["audio-bytes"], { type: "audio/webm" });
    const result = await transcribeAudioFile(blob, "tw");
    expect(result.text).toBe("Doctor/Nurse: How are you feeling today?\nPatient: I have a headache.");
    expect(result.turns).toHaveLength(2);
    expect(result.provider).toBe("openai");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
