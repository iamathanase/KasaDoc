import { describe, expect, it } from "vitest";
import { checkConflicts, doseLabel } from "@/lib/clinical/conflicts";
import { getPatient } from "@/lib/consultation/data";

describe("conflict engine", () => {
  const ama = getPatient("ama");
  const kofi = getPatient("kofi");
  it("blocks amoxicillin for a penicillin-allergic patient", () => {
    expect(checkConflicts(ama.meds[0]!, ama)?.kind).toBe("allergy");
  });
  it("allows the azithromycin alternative", () => {
    expect(checkConflicts(ama.meds[0]!.alternative!, ama)).toBeNull();
  });
  it("blocks ibuprofen with warfarin", () => {
    expect(checkConflicts(kofi.meds[0]!, kofi)?.kind).toBe("interaction");
  });
});

describe("weight-based dosing", () => {
  const aicha = getPatient("aicha");
  it("gives 2 tablets of artemether-lumefantrine at 22 kg", () => {
    expect(doseLabel(aicha.meds[0]!, 22)).toMatch(/^2 tablets/);
  });
  it("gives paracetamol 15 mg/kg, capped at 1000 mg", () => {
    expect(doseLabel(aicha.meds[2]!, 22)).toMatch(/^330 mg/);
    expect(doseLabel(aicha.meds[2]!, 90)).toMatch(/^1000 mg/);
  });
});
