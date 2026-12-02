import { describe, expect, it } from "vitest";
import { prescriptionConflict, prescriptionLine } from "@/lib/clinical/formulary";
describe("real-patient prescribing safety", () => {
  it("blocks a penicillin for a penicillin-allergic patient", () => { expect(prescriptionConflict("amoxicillin", { allergyGroups: ["penicillin"], currentMedIds: [] })?.kind).toBe("allergy"); });
  it("blocks ibuprofen for a patient taking warfarin", () => { expect(prescriptionConflict("ibuprofen", { allergyGroups: [], currentMedIds: ["warfarin"] })?.kind).toBe("interaction"); });
  it("blocks two interacting medicines prescribed together", () => { expect(prescriptionConflict("azithromycin", { allergyGroups: [], currentMedIds: [] }, ["warfarin"])).not.toBeNull(); });
  it("rejects medicines outside the formulary", () => { expect(prescriptionConflict("unknown", { allergyGroups: [], currentMedIds: [] })).not.toBeNull(); });
  it("allows paracetamol and caps the weight-based dose", () => {
    expect(prescriptionConflict("paracetamol", { allergyGroups: ["penicillin"], currentMedIds: ["warfarin"] })).toBeNull();
    expect(prescriptionLine("paracetamol", 90)?.dose).toContain("1000 mg");
  });
});
