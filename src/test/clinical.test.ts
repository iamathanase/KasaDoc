import { describe, expect, it } from "vitest";
import { aiDraftSchema, buildClinicalContext, formatTransfer, patientSchema, visitSchema } from "@/lib/clinical/schemas";
import { initialState, reducer } from "@/lib/consultation/store";
import { clampDock } from "@/lib/dock-position";
const patientId = "c7087585-7cbc-4626-8021-43519a9aeb8e";
describe("Private clinical workflows", () => {
  it("requires an explicit synthetic-data declaration before AI processing", () => {
    expect(aiDraftSchema.safeParse({ patientId, statements: "Synthetic symptoms", syntheticOnly: false }).success).toBe(false);
    expect(aiDraftSchema.safeParse({ patientId, statements: "Synthetic symptoms", syntheticOnly: true }).success).toBe(true);
  });
  it("requires clinician review before saving a visit", () => {
    const visit = { patientId, statements: "Reported headache", note: "Headache documented", aiAssisted: true };
    expect(visitSchema.safeParse({ ...visit, reviewed: false }).success).toBe(false);
    expect(visitSchema.safeParse({ ...visit, reviewed: true }).success).toBe(true);
  });
  it("uses supplied patient history without identifiers or timestamps", () => {
    const context = buildClinicalContext("Cough today", [{ statements: "Penicillin allergy reported", note: "Allergy recorded", created_at: "2026-11-29T12:00:00Z" }]);
    expect(JSON.parse(context)).toEqual({ previousVisits: [{ patientStatements: "Penicillin allergy reported", clinicianNote: "Allergy recorded" }], currentPatientStatements: "Cough today" });
  });
  it("preserves complete patient statements in the transfer record", () => {
    const record = formatTransfer("Test Patient", [{ statements: "I had pain on Monday.\nIt stopped on Tuesday.", note: "Reported pain resolved.", created_at: "2026-11-30T10:00:00Z" }]);
    expect(record).toContain("I had pain on Monday.\nIt stopped on Tuesday.");
    expect(record).toContain("Reported pain resolved.");
    expect(record).toContain("Records: 1");
  });
  it("validates a patient email rather than accepting arbitrary contact text", () => {
    expect(patientSchema.safeParse({ name: "Test Patient", email: "invalid", transferConsent: true }).success).toBe(false);
    expect(patientSchema.safeParse({ name: "Test Patient", email: "", transferConsent: false }).success).toBe(true);
  });
});
describe("Movable AI dock", () => {
  it("can be placed anywhere within the tab rather than snapped to a corner", () => {
    expect(clampDock({ x: 234, y: 280 }, { width: 770, height: 916 }, { width: 300, height: 80 })).toEqual({ x: 234, y: 280 });
  });
  it("keeps controls within the tab after an out-of-bounds drag", () => {
    expect(clampDock({ x: 900, y: -200 }, { width: 390, height: 844 }, { width: 300, height: 80 })).toEqual({ x: 78, y: 12 });
  });
});
describe("Consultation workflow actions", () => {
  it("supports adding/removing SOAP lines, custom orders, and restarting a visit", () => {
    let state = initialState();
    state = reducer(state, { type: "ADD_SOAP", section: "S", text: "Mild dizziness on standing" });
    const added = state.records[state.activeId]!.soap!;
    expect(added.some((item) => item.text === "Mild dizziness on standing")).toBe(true);
    state = reducer(state, { type: "ADD_CUSTOM_ORDER", list: "labs", name: "Fasting glucose" });
    expect(state.records[state.activeId]!.labs).toContain("Fasting glucose");
    state = reducer(state, { type: "DELETE_SOAP", itemId: added[0]!.id });
    expect(state.records[state.activeId]!.soap).toHaveLength(0);
    state = reducer(state, { type: "RESET_PATIENT" });
    expect(state.records[state.activeId]!.phase).toBe("idle");
    expect(state.records[state.activeId]!.soap).toBeNull();
  });
});