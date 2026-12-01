// Synthetic demo records only — fictional people for demonstrating KasaDoc.
const day = 86_400_000;
export const DEMO_TAG = "(demo)";
type DemoVisit = { daysAgo: number; statements: string; note: string; vitals: Record<string, string>; diagnoses: { code: string; label: string }[]; prescriptions: string[] };
export type DemoPatient = { name: string; email: string; weightKg: number; allergies: string[]; meds: string[]; reason: string; queue: "waiting" | "in_consult" | null; visits: DemoVisit[] };

export const DEMO_PATIENTS: DemoPatient[] = [
  { name: `Ama Mensah ${DEMO_TAG}`, email: "ama.demo@example.com", weightKg: 62, allergies: ["penicillin"], meds: ["salbutamol"], reason: "Sore throat and fever", queue: "waiting", visits: [
    { daysAgo: 42, statements: "Wheezing at night for a week, worse with dust. Using inhaler twice a day.", note: "S: Nocturnal wheeze x1 week, dust trigger.\nO: Scattered wheeze, SpO2 96%.\nA: Mild intermittent asthma, partially controlled.\nP: Continue salbutamol PRN, trigger avoidance, review in 6 weeks.", vitals: { bp: "116/74", hr: "88", temp: "36.8", rr: "18", spo2: "96", weight: "62" }, diagnoses: [{ code: "J45.20", label: "Mild intermittent asthma" }], prescriptions: ["Salbutamol inhaler 100 mcg, 2 puffs as needed"] },
    { daysAgo: 7, statements: "Headache and body pains for 3 days, slept under net most nights.", note: "S: Headache, myalgia x3 days.\nO: Temp 38.4, malaria RDT positive.\nA: Uncomplicated malaria.\nP: Artemether-lumefantrine 3 days, fluids, return if vomiting.", vitals: { bp: "112/70", hr: "98", temp: "38.4", rr: "18", spo2: "98", weight: "62" }, diagnoses: [{ code: "B54", label: "Unspecified malaria" }], prescriptions: ["Artemether-lumefantrine 80/480 mg, twice daily for 3 days"] },
  ] },
  { name: `Kwame Boateng ${DEMO_TAG}`, email: "kwame.demo@example.com", weightKg: 84, allergies: [], meds: ["amlodipine", "metformin"], reason: "Blood pressure review", queue: "in_consult", visits: [
    { daysAgo: 90, statements: "Feeling well. Sometimes forgets the evening metformin.", note: "S: Adherence gaps with evening dose.\nO: BP 148/92, fasting glucose 8.1.\nA: Hypertension and type 2 diabetes, suboptimal control.\nP: Start amlodipine 5 mg, adherence counselling, HbA1c next visit.", vitals: { bp: "148/92", hr: "76", temp: "36.6", rr: "16", spo2: "98", weight: "86" }, diagnoses: [{ code: "I10", label: "Essential hypertension" }, { code: "E11.9", label: "Type 2 diabetes without complications" }], prescriptions: ["Amlodipine 5 mg, once daily", "Metformin 500 mg, twice daily"] },
    { daysAgo: 30, statements: "Taking all tablets now. Walking every morning.", note: "S: Good adherence, daily walks.\nO: BP 134/84, weight down 2 kg.\nA: Improving control.\nP: Continue current plan, review in 1 month.", vitals: { bp: "134/84", hr: "72", temp: "36.5", rr: "16", spo2: "99", weight: "84" }, diagnoses: [{ code: "I10", label: "Essential hypertension" }], prescriptions: ["Amlodipine 5 mg, once daily"] },
  ] },
  { name: `Efua Asante ${DEMO_TAG}`, email: "efua.demo@example.com", weightKg: 14, allergies: ["sulfonamide"], meds: [], reason: "Diarrhoea, 2 days (child)", queue: "waiting", visits: [
    { daysAgo: 120, statements: "Mother reports cough and runny nose for 4 days, eating well.", note: "S: Coryza and cough x4 days.\nO: Afebrile, chest clear.\nA: Common cold.\nP: Supportive care, paracetamol for discomfort.", vitals: { bp: "", hr: "110", temp: "37.2", rr: "26", spo2: "98", weight: "13.5" }, diagnoses: [{ code: "J00", label: "Acute nasopharyngitis" }], prescriptions: ["Paracetamol 210 mg, every 6 hours as needed"] },
  ] },
  { name: `Yaw Owusu ${DEMO_TAG}`, email: "", weightKg: 71, allergies: ["nsaid"], meds: ["warfarin"], reason: "Knee pain", queue: null, visits: [
    { daysAgo: 14, statements: "Right knee painful after football, swelling yesterday.", note: "S: R knee pain after twisting injury.\nO: Mild effusion, stable ligaments.\nA: Knee sprain. On warfarin — NSAIDs avoided.\nP: Rest, ice, paracetamol, review in 1 week.", vitals: { bp: "122/78", hr: "70", temp: "36.7", rr: "14", spo2: "99", weight: "71" }, diagnoses: [{ code: "S83.9", label: "Sprain of knee" }], prescriptions: ["Paracetamol 1000 mg, every 6 hours as needed"] },
  ] },
  { name: `Abena Darko ${DEMO_TAG}`, email: "abena.demo@example.com", weightKg: 58, allergies: [], meds: [], reason: "Antenatal check", queue: null, visits: [] },
];

export const DEMO_REQUESTS = [
  { category: "records" as const, subject: "Copy of visit history for referral", message: "Demo request: please prepare a record export for Korle Bu referral." },
  { category: "technical" as const, subject: "Recorder not picking up audio", message: "Demo request: microphone permission prompt did not appear on tablet." },
];

export function demoDate(daysAgo: number) { return new Date(Date.now() - daysAgo * day).toISOString(); }

/** Client-side portal preview built from the first demo patient. */
export const DEMO_PORTAL_RECORDS = [DEMO_PATIENTS[0]!].map((p, i) => ({ id: `demo-${i}`, name: p.name, visits: p.visits.map((v, j) => ({ id: `demo-${i}-${j}`, patient_id: `demo-${i}`, ai_assisted: true, statements: v.statements, note: v.note, created_at: demoDate(v.daysAgo) })).reverse() }));
