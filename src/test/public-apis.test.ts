import { describe, expect, it } from "vitest";
import { extractMedicalQueries, extractVitalsFromText } from "@/lib/clinical/disease-intel";
import { normalizeDrugQuery, stripHtmlTags } from "@/lib/clinical/public-apis";

describe("Public clinical API helpers", () => {
  it("maps international drug names to US RxNorm/FDA equivalents", () => {
    expect(normalizeDrugQuery("Paracetamol")).toBe("acetaminophen");
    expect(normalizeDrugQuery("Salbutamol inhaler")).toBe("albuterol");
    expect(normalizeDrugQuery("Amoxicillin")).toBe("Amoxicillin");
  });

  it("strips inline HTML tags from Europe PMC article titles", () => {
    expect(stripHtmlTags("Malaria <b>treatment</b> in   Ghana")).toBe("Malaria treatment in Ghana");
  });

  it("extracts disease queries and explicit vitals from free-text clinical statements", () => {
    const terms = extractMedicalQueries(
      "Patient complains of typhoid fever and severe headache since 3 days. BP 120/80, Temp 38.9 C",
    );
    expect(terms.some((t) => /typhoid|fever|headache/i.test(t))).toBe(true);
    expect(extractMedicalQueries("Tell me about typhoid fever")).toEqual(["typhoid fever"]);

    const vitals = extractVitalsFromText("BP 120/80, HR 96, Temp 38.9 °C, SpO2 97%, Weight 64 kg");
    expect(vitals).toEqual({
      bp: "120/80",
      hr: "96",
      temp: "38.9",
      rr: "",
      spo2: "97",
      weight: "64",
    });
  });
});
