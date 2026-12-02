import { NextResponse } from "next/server";
import { z } from "zod";
import { extractMedicalQueries, lookupUniversalDisease } from "@/lib/clinical/disease-intel";
import { lookupDrugMonograph } from "@/lib/clinical/public-apis";
import { classifySupportTopic } from "@/lib/help/support";

const chatSchema = z.object({
  message: z.string().trim().min(1).max(600),
});

export async function POST(request: Request) {
  try {
    const { message } = chatSchema.parse(await request.json());
    const topic = classifySupportTopic(message);
    const citations: Array<{ label: string; url: string }> = [];

    const openAiKey = process.env.OPENAI_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    if (openAiKey || geminiKey) {
      const terms = extractMedicalQueries(message, 1);
      const disease = terms[0] ? await lookupUniversalDisease(terms[0]).catch(() => null) : null;
      if (disease?.medlinePlusUrl) {
        citations.push({ label: `MedlinePlus: ${disease.title}`, url: disease.medlinePlusUrl });
      }
      if (disease?.wikipediaUrl) {
        citations.push({ label: `Reference: ${disease.title}`, url: disease.wikipediaUrl });
      }

      const systemPrompt =
        "You are KasaDoc's real support and clinical-reference assistant. Answer concisely and accurately about KasaDoc (clinician accounts, patient portal with 6-digit TOTP authenticator, HL7 FHIR R4 hospital transfers, live consultation workspace, and global clinical reference lookup). Do not give autonomous personal medical diagnosis; encourage users to consult a licensed clinician for personal care. Use any supplied live medical reference context when relevant.";
      const userPrompt = disease?.summary
        ? `Question: ${message}\n\nLive medical reference (${disease.title}): ${disease.summary}`
        : message;

      if (openAiKey) {
        try {
          const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${openAiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: process.env.OPENAI_DRAFT_MODEL || "gpt-4o-mini",
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt },
              ],
            }),
            signal: AbortSignal.timeout(10000),
          });

          if (aiRes.ok) {
            const payload = (await aiRes.json()) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const reply = payload.choices?.[0]?.message?.content?.trim();
            if (reply) {
              return NextResponse.json({ reply, citations, source: "openai" });
            }
          }
        } catch {
          // Fall back to Gemini below
        }
      }

      if (geminiKey) {
        for (const model of [
          process.env.GEMINI_DRAFT_MODEL || "gemini-3.5-flash-lite",
          "gemini-3.1-flash-lite-preview",
          "gemini-3.5-flash",
        ]) {
          try {
            const gRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
              {
                method: "POST",
                headers: {
                  "x-goog-api-key": geminiKey,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  systemInstruction: { parts: [{ text: systemPrompt }] },
                  contents: [{ role: "user", parts: [{ text: userPrompt }] }],
                }),
                signal: AbortSignal.timeout(10000),
              },
            );
            if (!gRes.ok) continue;
            const gPayload = (await gRes.json()) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            const reply = (
              gPayload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? ""
            ).trim();
            if (reply) {
              return NextResponse.json({ reply, citations, source: "gemini" });
            }
          } catch {
            // Try next Gemini model
          }
        }
      }
    }

    // Live public-API grounded responses when OpenAI key is not configured
    if (topic === "records") {
      return NextResponse.json({
        reply:
          "To open your visit history, go to the Patient Portal (/portal), sign in with the exact email your clinician saved (and have portal access enabled on your record), then enter your 6-digit TOTP authenticator code. Records are never stored in browser storage.",
        citations: [{ label: "Open Patient Portal", url: "/portal" }],
        source: "kasadoc-guide",
      });
    }
    if (topic === "transfer") {
      return NextResponse.json({
        reply:
          "Your clinician can export your complete history as readable text or an HL7 FHIR R4 bundle once your transfer consent is saved on your patient record. Open any patient in /patients, check 'Patient agrees to receive or export their records', save, and click 'Prepare record'.",
        citations: [{ label: "Open Patients Workspace", url: "/patients" }],
        source: "kasadoc-guide",
      });
    }
    if (topic === "code") {
      return NextResponse.json({
        reply:
          "KasaDoc's Patient Portal uses a 6-digit TOTP code (Google Authenticator, Microsoft Authenticator, or any TOTP app) to reach aal2 assurance before unlocking health records. Codes refresh every 30 seconds.",
        citations: [{ label: "Open Patient Portal", url: "/portal" }],
        source: "kasadoc-guide",
      });
    }
    if (topic === "auth") {
      return NextResponse.json({
        reply:
          "Use /auth to sign in or create a clinician account with email and password, or /reset-password to recover your password. If your Supabase project has Confirm Email enabled without custom SMTP, turn off Confirm Email in Supabase Auth settings or add SUPABASE_SERVICE_ROLE_KEY to .env for instant signup.",
        citations: [{ label: "Open Sign In", url: "/auth" }],
        source: "kasadoc-guide",
      });
    }

    // Check if the user asked about any disease or drug in the world — query live NIH/openFDA/Wikipedia!
    const terms = extractMedicalQueries(message, 1);
    const queryTerm = terms[0] || message;
    const [disease, drug] = await Promise.all([
      lookupUniversalDisease(queryTerm).catch(() => null),
      lookupDrugMonograph(queryTerm).catch(() => null),
    ]);

    if (disease && (disease.summary || disease.icd10Codes.length > 0)) {
      if (disease.medlinePlusUrl) {
        citations.push({ label: `NIH MedlinePlus: ${disease.title}`, url: disease.medlinePlusUrl });
      }
      if (disease.wikipediaUrl) {
        citations.push({ label: `Reference: ${disease.title}`, url: disease.wikipediaUrl });
      }
      const icdText = disease.icd10Codes
        .slice(0, 3)
        .map((c) => `${c.code} (${c.label})`)
        .join(", ");
      const replyParts = [
        `${disease.title}${icdText ? ` — ICD-10-CM: ${icdText}` : ""}`,
        disease.summary ?? "",
        "For personal medical decisions, consult a licensed clinician.",
      ].filter(Boolean);
      return NextResponse.json({
        reply: replyParts.join("\n\n"),
        citations,
        source: "live-clinical-apis",
      });
    }

    if (drug && (drug.indications || drug.rxcui)) {
      if (drug.dailymedLabels[0]) {
        citations.push({ label: "NIH DailyMed Label", url: drug.dailymedLabels[0].url });
      }
      return NextResponse.json({
        reply: `${drug.rxName || drug.query}${drug.rxcui ? ` (RxCUI ${drug.rxcui})` : ""}: ${
          drug.indications || drug.warnings || "Found in NIH RxNorm / openFDA."
        }`,
        citations,
        source: "live-clinical-apis",
      });
    }

    return NextResponse.json({
      reply:
        "I can help with KasaDoc accounts, 6-digit portal access, FHIR hospital transfers, or look up any disease, ICD-10 code, or medication worldwide. You can also submit a tracked support ticket on this page or message our team directly on WhatsApp.",
      citations: [{ label: "Open Clinical Reference Hub", url: "/reference" }],
      source: "kasadoc-guide",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Support chat failed." },
      { status: 400 },
    );
  }
}
