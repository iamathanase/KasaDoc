import type { Conflict, MedSuggestion, Patient } from "@/lib/consultation/types";

interface InteractionRule {
  a: string;
  b: string;
  reason: string;
}

export const INTERACTIONS: InteractionRule[] = [
  {
    a: "nsaid",
    b: "anticoagulant",
    reason: "NSAIDs with warfarin sharply raise bleeding risk (antiplatelet effect + GI mucosal injury).",
  },
  {
    a: "macrolide",
    b: "anticoagulant",
    reason: "Macrolides inhibit warfarin metabolism and can raise INR.",
  },
];

/** Checks a drug against the patient's allergies and current or co-prescribed medicines. */
export function checkConflicts(
  med: MedSuggestion,
  patient: Pick<Patient, "allergies" | "currentMeds">,
  coPrescribed: MedSuggestion[] = [],
): Conflict | null {
  for (const allergy of patient.allergies) {
    const hit = med.classes.find((c) => allergy.classes.includes(c));
    if (hit) {
      return {
        kind: "allergy",
        title: `${allergy.name} allergy`,
        detail: `${med.drug} belongs to the ${hit} class. Documented reaction: ${allergy.reaction}.`,
        i18n: { title: ["{name} allergy", { name: allergy.name }], detail: ["{drug} belongs to the {cls} class. Documented reaction: {reaction}.", { drug: med.drug, cls: hit, reaction: allergy.reaction }] },
      };
    }
  }
  const others = [
    ...patient.currentMeds.map((m) => ({ name: m.name, classes: m.classes })),
    ...coPrescribed.filter((m) => m.id !== med.id).map((m) => ({ name: m.drug, classes: m.classes })),
  ];
  for (const other of others) {
    for (const rule of INTERACTIONS) {
      const forward = med.classes.includes(rule.a) && other.classes.includes(rule.b);
      const backward = med.classes.includes(rule.b) && other.classes.includes(rule.a);
      if (forward || backward) {
        return {
          kind: "interaction",
          title: `Interaction with ${other.name}`,
          detail: rule.reason,
          i18n: { title: ["Interaction with {name}", { name: other.name }], detail: [rule.reason, {}] },
        };
      }
    }
  }
  return null;
}

/** Dose label adjusted for the patient's weight. */
export function doseLabel(med: MedSuggestion, weightKg: number): string {
  const d = med.dose;
  if (d.kind === "fixed") return d.label;
  if (d.kind === "perKg") {
    const mg = Math.min(Math.round((d.mgPerKg * weightKg) / 10) * 10, d.maxMg);
    return `${mg} mg (${d.mgPerKg} mg/kg)`;
  }
  const band = d.bands.find((b) => weightKg >= b.minKg && weightKg < b.maxKg);
  return band ? `${band.label} (${band.minKg}–${band.maxKg} kg band)` : "Weight outside dosing bands — calculate manually";
}
