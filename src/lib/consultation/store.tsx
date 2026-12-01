"use client";

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from "react";
import { checkConflicts } from "@/lib/clinical/conflicts";
import { CLINICIAN, PATIENTS, getPatient } from "./data";
import type { MedSuggestion, SoapItem, SoapSection } from "./types";

export type Phase =
  | "idle"
  | "consent"
  | "listening"
  | "paused"
  | "synthesizing"
  | "draft"
  | "signed";
export type Status = "waiting" | "checked-in" | "in-consult" | "signed";

export interface AuditEntry {
  ts: string;
  action: string;
  actor: string;
  kind: "view" | "edit" | "ai" | "safety" | "sign" | "sync";
}

export interface ConsultRecord {
  status: Status;
  phase: Phase;
  elapsed: number;
  revealed: number;
  soap: SoapItem[] | null;
  editedIds: string[];
  selectedMeds: string[];
  labs: string[];
  imaging: string[];
  customLabs?: string[];
  customImaging?: string[];
  discharge: string;
  audit: AuditEntry[];
  signedAt?: string;
  synced: boolean;
}

export interface KasaState {
  online: boolean;
  activeId: string;
  queue: string[];
  records: Record<string, ConsultRecord>;
}

export type Action =
  | { type: "LOAD"; state: KasaState }
  | { type: "SELECT"; id: string }
  | { type: "PHASE"; phase: Phase }
  | { type: "TICK" }
  | { type: "FINISH" }
  | { type: "SYNTH_DONE" }
  | { type: "EDIT_SOAP"; itemId: string; text: string }
  | { type: "ADD_SOAP"; section: SoapSection; text: string }
  | { type: "DELETE_SOAP"; itemId: string }
  | { type: "TOGGLE_MED"; med: MedSuggestion }
  | { type: "TOGGLE_ORDER"; list: "labs" | "imaging"; name: string }
  | { type: "ADD_CUSTOM_ORDER"; list: "labs" | "imaging"; name: string }
  | { type: "DISCHARGE"; text: string }
  | { type: "SIGN" }
  | { type: "TOGGLE_ONLINE" }
  | { type: "RESET_PATIENT" }
  | { type: "RESET" };

const now = () => new Date().toISOString();
const entry = (
  action: string,
  kind: AuditEntry["kind"],
  actor = CLINICIAN.name,
): AuditEntry => ({ ts: now(), action, actor, kind });

function blankRecord(): ConsultRecord {
  return {
    status: "waiting",
    phase: "idle",
    elapsed: 0,
    revealed: 0,
    soap: null,
    editedIds: [],
    selectedMeds: [],
    labs: [],
    imaging: [],
    customLabs: [],
    customImaging: [],
    discharge: "",
    audit: [],
    synced: true,
  };
}

function draftedRecord(id: string): ConsultRecord {
  const patient = getPatient(id);
  const soap = patient.soap.map((s) => ({ ...s }));
  const discharge = `${patient.name} (${patient.age}${patient.sex}) seen for ${patient.complaint.toLowerCase()}.\n\nAssessment: ${soap.filter((s) => s.section === "A").map((s) => s.text).join("; ")}.\n\nPlan: ${soap.filter((s) => s.section === "P").map((s) => s.text).join("; ")}.`;
  return {
    ...blankRecord(),
    status: "in-consult",
    phase: "draft",
    revealed: patient.transcript.length,
    soap,
    labs: patient.labs.filter((l) => l.suggested).map((l) => l.name),
    imaging: patient.imaging.filter((l) => l.suggested).map((l) => l.name),
    discharge,
    audit: [entry("AI draft generated — SOAP note, medications, orders", "ai", "KasaDoc AI")],
  };
}

export function initialState(): KasaState {
  const records: Record<string, ConsultRecord> = {};
  // First patient stays idle to demo recording; the rest open with a ready SOAP draft.
  PATIENTS.forEach((p, i) => {
    records[p.id] = i === 0 ? blankRecord() : draftedRecord(p.id);
  });
  return { online: true, activeId: PATIENTS[0]!.id, queue: [], records };
}

/** Every selectable med for a patient: primaries plus their alternatives. */
export function allMeds(patientId: string): MedSuggestion[] {
  return getPatient(patientId).meds.flatMap((m) => (m.alternative ? [m, m.alternative] : [m]));
}

function update(
  state: KasaState,
  id: string,
  fn: (r: ConsultRecord) => ConsultRecord,
): KasaState {
  const rec = state.records[id] ?? blankRecord();
  return { ...state, records: { ...state.records, [id]: fn(rec) } };
}

export function reducer(state: KasaState, action: Action): KasaState {
  const id = state.activeId;
  const patient = getPatient(id);
  switch (action.type) {
    case "LOAD":
      return action.state;
    case "RESET":
      return initialState();
    case "RESET_PATIENT":
      return update(state, id, () => ({
        ...blankRecord(),
        audit: [entry("Visit restarted", "view")],
      }));
    case "SELECT": {
      const next = { ...state, activeId: action.id };
      return update(next, action.id, (r) => ({
        ...r,
        status: r.status === "waiting" ? "checked-in" : r.status,
        audit: [
          ...r.audit,
          entry(r.status === "waiting" ? "Checked in · record opened" : "Record viewed", "view"),
        ],
      }));
    }
    case "PHASE":
      return update(state, id, (r) => {
        if (r.phase === "signed") return r;
        const audit = [...r.audit];
        if (action.phase === "listening" && r.phase === "consent") {
          audit.push(entry("Patient consent confirmed · ambient recording started", "ai"));
        }
        if (action.phase === "paused") audit.push(entry("Privacy pause — recording stopped", "ai"));
        if (action.phase === "listening" && r.phase === "paused") {
          audit.push(entry("Recording resumed", "ai"));
        }
        return {
          ...r,
          phase: action.phase,
          status: action.phase === "listening" ? "in-consult" : r.status,
          audit,
        };
      });
    case "TICK":
      return update(state, id, (r) => {
        if (r.phase !== "listening") return r;
        const elapsed = r.elapsed + 1;
        const revealed =
          elapsed % 2 === 0
            ? Math.min(r.revealed + 1, patient.transcript.length)
            : Math.max(r.revealed, 1);
        return { ...r, elapsed, revealed };
      });
    case "FINISH":
      return update(state, id, (r) => ({
        ...r,
        phase: "synthesizing",
        revealed: patient.transcript.length,
        audit: [...r.audit, entry("Recording ended · synthesizing note", "ai")],
      }));
    case "SYNTH_DONE":
      return update(state, id, (r) => {
        if (r.phase !== "synthesizing") return r;
        const soap = patient.soap.map((s) => ({ ...s }));
        const discharge = `${patient.name} (${patient.age}${patient.sex}) seen for ${patient.complaint.toLowerCase()}.\n\nAssessment: ${soap.filter((s) => s.section === "A").map((s) => s.text).join("; ")}.\n\nPlan: ${soap.filter((s) => s.section === "P").map((s) => s.text).join("; ")}.`;
        return {
          ...r,
          phase: "draft",
          soap,
          labs: patient.labs.filter((l) => l.suggested).map((l) => l.name),
          imaging: patient.imaging.filter((l) => l.suggested).map((l) => l.name),
          discharge,
          audit: [
            ...r.audit,
            entry("AI draft generated — SOAP note, medications, orders", "ai", "KasaDoc AI"),
          ],
        };
      });
    case "EDIT_SOAP":
      return update(state, id, (r) => {
        if (!r.soap || r.phase === "signed") return r;
        return {
          ...r,
          soap: r.soap.map((s) => (s.id === action.itemId ? { ...s, text: action.text } : s)),
          editedIds: r.editedIds.includes(action.itemId)
            ? r.editedIds
            : [...r.editedIds, action.itemId],
          audit: [...r.audit, entry(`Edited SOAP item: "${action.text.slice(0, 48)}"`, "edit")],
        };
      });
    case "ADD_SOAP":
      return update(state, id, (r) => {
        const clean = action.text.trim();
        if (!clean || r.phase === "signed") return r;
        const itemId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const sourceId = patient.transcript[Math.max(r.revealed - 1, 0)]?.id ?? "";
        const nextSoap = [
          ...(r.soap ?? []),
          { id: itemId, section: action.section, text: clean, sourceId },
        ];
        return {
          ...r,
          phase: r.phase === "idle" ? "draft" : r.phase,
          soap: nextSoap,
          editedIds: [...r.editedIds, itemId],
          audit: [
            ...r.audit,
            entry(`Added ${action.section} note: "${clean.slice(0, 48)}"`, "edit"),
          ],
        };
      });
    case "DELETE_SOAP":
      return update(state, id, (r) => {
        if (!r.soap || r.phase === "signed") return r;
        const removed = r.soap.find((s) => s.id === action.itemId);
        return {
          ...r,
          soap: r.soap.filter((s) => s.id !== action.itemId),
          audit: removed
            ? [...r.audit, entry(`Removed SOAP item: "${removed.text.slice(0, 48)}"`, "edit")]
            : r.audit,
        };
      });
    case "TOGGLE_MED":
      return update(state, id, (r) => {
        if (r.phase !== "draft") return r;
        if (r.selectedMeds.includes(action.med.id)) {
          return {
            ...r,
            selectedMeds: r.selectedMeds.filter((m) => m !== action.med.id),
            audit: [...r.audit, entry(`Removed ${action.med.drug}`, "edit")],
          };
        }
        const co = allMeds(id).filter((m) => r.selectedMeds.includes(m.id));
        const conflict = checkConflicts(action.med, patient, co);
        if (conflict) {
          return {
            ...r,
            audit: [
              ...r.audit,
              entry(`Blocked ${action.med.drug}: ${conflict.title}`, "safety", "Conflict engine"),
            ],
          };
        }
        return {
          ...r,
          selectedMeds: [...r.selectedMeds, action.med.id],
          audit: [...r.audit, entry(`Selected ${action.med.drug}`, "edit")],
        };
      });
    case "TOGGLE_ORDER":
      return update(state, id, (r) => {
        if (r.phase === "signed") return r;
        const list = r[action.list];
        return {
          ...r,
          [action.list]: list.includes(action.name)
            ? list.filter((n) => n !== action.name)
            : [...list, action.name],
        };
      });
    case "ADD_CUSTOM_ORDER":
      return update(state, id, (r) => {
        const clean = action.name.trim();
        if (!clean || r.phase === "signed") return r;
        const listKey = action.list;
        const customKey = action.list === "labs" ? "customLabs" : "customImaging";
        const existingCustom = r[customKey] ?? [];
        const existingSelected = r[listKey];
        return {
          ...r,
          [customKey]: existingCustom.includes(clean)
            ? existingCustom
            : [...existingCustom, clean],
          [listKey]: existingSelected.includes(clean)
            ? existingSelected
            : [...existingSelected, clean],
          audit: [
            ...r.audit,
            entry(
              `Added ${action.list === "labs" ? "lab" : "imaging"} order: ${clean}`,
              "edit",
            ),
          ],
        };
      });
    case "DISCHARGE":
      return update(state, id, (r) =>
        r.phase === "signed" ? r : { ...r, discharge: action.text },
      );
    case "SIGN": {
      const rec = state.records[id];
      if (!rec || rec.phase !== "draft") return state;
      const signedAt = now();
      const meds = allMeds(id)
        .filter((m) => rec.selectedMeds.includes(m.id))
        .map((m) => m.drug);
      const audit = [
        ...rec.audit,
        entry(`Signed & finalized by ${CLINICIAN.name} (${CLINICIAN.credential})`, "sign"),
      ];
      const dispatched = `e-Prescription (${meds.join(", ") || "none"}) · ${rec.labs.length} lab · ${rec.imaging.length} imaging`;
      audit.push(
        entry(
          state.online ? `Dispatched: ${dispatched}` : `Queued offline: ${dispatched}`,
          "sync",
        ),
      );
      const next = { ...state, queue: state.online ? state.queue : [...state.queue, id] };
      return update(next, id, (r) => ({
        ...r,
        phase: "signed",
        status: "signed",
        signedAt,
        synced: state.online,
        audit,
      }));
    }
    case "TOGGLE_ONLINE": {
      if (state.online) return { ...state, online: false };
      let next: KasaState = { ...state, online: true, queue: [] };
      for (const qid of state.queue) {
        next = update(next, qid, (r) => ({
          ...r,
          synced: true,
          audit: [
            ...r.audit,
            entry("Synced to clinic server · orders dispatched", "sync", "Sync service"),
          ],
        }));
      }
      return next;
    }
  }
}

const KEY = "kasadoc-v2";
const Ctx = createContext<{ state: KasaState; dispatch: Dispatch<Action> } | null>(null);

export function KasaProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const loaded = useRef(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) dispatch({ type: "LOAD", state: JSON.parse(raw) as KasaState });
    } catch {
      /* ignore corrupt storage */
    }
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (loaded.current) localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);
  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function useKasa() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useKasa outside KasaProvider");
  const record = c.state.records[c.state.activeId] ?? blankRecord();
  return { ...c, patient: getPatient(c.state.activeId), record };
}
