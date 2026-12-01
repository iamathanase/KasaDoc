export type Lang = "tw" | "en" | "fr";
export type Speaker = "clinician" | "patient";
export type SoapSection = "S" | "O" | "A" | "P";

export interface Line {
  id: string;
  speaker: Speaker;
  lang: Lang;
  original: string;
  translation?: string;
}

export interface SoapItem {
  id: string;
  section: SoapSection;
  text: string;
  sourceId: string;
}

export type DoseRule =
  | { kind: "fixed"; label: string }
  | { kind: "perKg"; mgPerKg: number; maxMg: number }
  | { kind: "weightBand"; bands: { minKg: number; maxKg: number; label: string }[] };

export interface MedSuggestion {
  id: string;
  drug: string;
  classes: string[];
  dose: DoseRule;
  frequency: string;
  duration: string;
  route: string;
  rationale: string;
  sourceId: string;
  alternative?: MedSuggestion;
}

export interface Allergy {
  name: string;
  classes: string[];
  reaction: string;
}

export interface CurrentMed {
  name: string;
  dose: string;
  classes: string[];
}

export interface Vital {
  key: string;
  label: string;
  unit: string;
  value: string;
  history: number[];
  abnormal: boolean;
  note?: string;
}

export interface OrderOption {
  name: string;
  suggested: boolean;
}

export interface Patient {
  id: string;
  upid: string;
  name: string;
  age: number;
  sex: "F" | "M";
  weightKg: number;
  arrival: string;
  complaint: string;
  conditions: string[];
  allergies: Allergy[];
  currentMeds: CurrentMed[];
  vitals: Vital[];
  transcript: Line[];
  soap: SoapItem[];
  meds: MedSuggestion[];
  labs: OrderOption[];
  imaging: OrderOption[];
}

export interface Conflict {
  kind: "allergy" | "interaction";
  title: string;
  detail: string;
  /** English templates + vars for translated display via tr(). */
  i18n?: { title: [string, Record<string, string>]; detail: [string, Record<string, string>] };
}
