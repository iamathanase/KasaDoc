import { describe, expect, it } from "vitest";
import { buildFhirBundle } from "@/lib/clinical/schemas";
describe("Hospital export", () => {
  it("produces a FHIR bundle with the patient and one document per visit", () => {
    const b = buildFhirBundle({ id: "c7087585-7cbc-4626-8021-43519a9aeb8e", name: "Ama", email: "" }, [{ statements: "Héadache", note: "Rest", created_at: "2026-01-01T00:00:00Z" }]);
    expect(b.entry[0]!.resource.resourceType).toBe("Patient");
    expect(b.entry).toHaveLength(2);
    expect(b.entry[1]!.resource.resourceType).toBe("DocumentReference");
  });
});
