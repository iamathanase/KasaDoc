import { checkConflicts, doseLabel } from "./conflicts";
import type { Conflict, MedSuggestion } from "@/lib/consultation/types";

/** Allergy groups a clinician can record; each maps to drug classes used by checkConflicts. */
export const ALLERGY_GROUPS = [
  { id: "penicillin", label: "Penicillins", classes: ["penicillin", "beta-lactam"] },
  { id: "sulfonamide", label: "Sulfonamides (sulfa)", classes: ["sulfonamide"] },
  { id: "nsaid", label: "NSAIDs (e.g. ibuprofen)", classes: ["nsaid"] },
  { id: "macrolide", label: "Macrolides", classes: ["macrolide"] },
  { id: "artemisinin", label: "Artemisinins", classes: ["artemisinin"] },
] as const;

const med = (m: Omit<MedSuggestion, "rationale" | "sourceId">): MedSuggestion => ({ ...m, rationale: "", sourceId: "" });

/** Small primary-care formulary for the Ghana pilot. Doses are for clinician confirmation, not autonomous use. */
export const FORMULARY: MedSuggestion[] = [
  med({ id: "amoxicillin", drug: "Amoxicillin", classes: ["penicillin", "beta-lactam"], dose: { kind: "perKg", mgPerKg: 25, maxMg: 1000 }, frequency: "every 12 hours", duration: "5 days", route: "oral" }),
  med({ id: "azithromycin", drug: "Azithromycin", classes: ["macrolide"], dose: { kind: "perKg", mgPerKg: 10, maxMg: 500 }, frequency: "once daily", duration: "3 days", route: "oral" }),
  med({ id: "cotrimoxazole", drug: "Co-trimoxazole", classes: ["sulfonamide"], dose: { kind: "fixed", label: "960 mg" }, frequency: "every 12 hours", duration: "5 days", route: "oral" }),
  med({ id: "artemether-lumefantrine", drug: "Artemether-lumefantrine", classes: ["artemisinin"], dose: { kind: "weightBand", bands: [{ minKg: 5, maxKg: 15, label: "1 tablet" }, { minKg: 15, maxKg: 25, label: "2 tablets" }, { minKg: 25, maxKg: 35, label: "3 tablets" }, { minKg: 35, maxKg: 300, label: "4 tablets" }] }, frequency: "twice daily", duration: "3 days", route: "oral" }),
  med({ id: "paracetamol", drug: "Paracetamol", classes: ["analgesic"], dose: { kind: "perKg", mgPerKg: 15, maxMg: 1000 }, frequency: "every 6 hours as needed", duration: "3 days", route: "oral" }),
  med({ id: "ibuprofen", drug: "Ibuprofen", classes: ["nsaid"], dose: { kind: "perKg", mgPerKg: 10, maxMg: 400 }, frequency: "every 8 hours with food", duration: "3 days", route: "oral" }),
  med({ id: "ors", drug: "Oral rehydration salts", classes: ["electrolyte"], dose: { kind: "fixed", label: "1 sachet in 1 L water" }, frequency: "after each loose stool", duration: "until diarrhoea stops", route: "oral" }),
  med({ id: "amlodipine", drug: "Amlodipine", classes: ["ccb"], dose: { kind: "fixed", label: "5 mg" }, frequency: "once daily", duration: "ongoing", route: "oral" }),
  med({ id: "warfarin", drug: "Warfarin", classes: ["anticoagulant"], dose: { kind: "fixed", label: "as per INR plan" }, frequency: "once nightly", duration: "ongoing", route: "oral" }),
  med({ id: "salbutamol", drug: "Salbutamol inhaler", classes: ["beta-agonist"], dose: { kind: "fixed", label: "100 mcg, 2 puffs" }, frequency: "as needed", duration: "ongoing", route: "inhaled" }),
  med({ id: "metformin", drug: "Metformin", classes: ["biguanide"], dose: { kind: "fixed", label: "500 mg" }, frequency: "twice daily with meals", duration: "ongoing", route: "oral" }),
];
export const findMed = (id: string) => FORMULARY.find((m) => m.id === id);

export type SafetyProfile = { allergyGroups: string[]; currentMedIds: string[] };
function toPatient(p: SafetyProfile) {
  return {
    allergies: ALLERGY_GROUPS.filter((g) => p.allergyGroups.includes(g.id)).map((g) => ({ name: g.label, classes: [...g.classes], reaction: "recorded allergy" })),
    currentMeds: p.currentMedIds.map(findMed).filter((m): m is MedSuggestion => !!m).map((m) => ({ name: m.drug, dose: "", classes: m.classes })),
  };
}
/** Returns the conflict blocking this medicine, or null when it is safe to select. */
export function prescriptionConflict(medId: string, profile: SafetyProfile, otherIds: string[] = []): Conflict | null {
  const m = findMed(medId); if (!m) return { kind: "interaction", title: "Unknown medicine", detail: "Only formulary medicines can be prescribed." };
  return checkConflicts(m, toPatient(profile), otherIds.map(findMed).filter((x): x is MedSuggestion => !!x));
}
export type PrescriptionLine = { medId: string; drug: string; dose: string; frequency: string; duration: string; route: string };
export function prescriptionLine(medId: string, weightKg: number | null): PrescriptionLine | null {
  const m = findMed(medId); if (!m) return null;
  const dose = m.dose.kind === "fixed" ? m.dose.label : weightKg ? doseLabel(m, weightKg) : "Record weight to calculate dose";
  return { medId, drug: m.drug, dose, frequency: m.frequency, duration: m.duration, route: m.route };
}
