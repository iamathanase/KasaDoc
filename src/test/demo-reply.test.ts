import { describe, expect, it } from "vitest";
import { replyKey } from "@/components/help/DemoPanels";
describe("WhatsApp demo replies", () => {
  it("answers record questions in all three languages", () => {
    expect(replyKey("How do I see my records?")).toBe("demo.wa.records");
    expect(replyKey("Je veux mon dossier")).toBe("demo.wa.records");
    expect(replyKey("Me pɛ me nkrataa")).toBe("demo.wa.records");
  });
  it("falls back to a human handoff", () => { expect(replyKey("hello")).toBe("demo.wa.fallback"); });
});
