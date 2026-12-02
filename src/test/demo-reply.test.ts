import { describe, expect, it } from "vitest";
import { replyKey } from "@/components/help/DemoPanels";
import { classifySupportTopic } from "@/lib/help/support";

describe("Help Center topic routing", () => {
  it("answers record questions in all three languages", () => {
    expect(replyKey("How do I see my records?")).toBe("demo.wa.records");
    expect(replyKey("Je veux mon dossier")).toBe("demo.wa.records");
    expect(replyKey("Me pɛ me nkrataa")).toBe("demo.wa.records");
  });

  it("classifies clinical, auth, and general queries", () => {
    expect(classifySupportTopic("Cannot sign in or confirm email")).toBe("auth");
    expect(classifySupportTopic("What is the dose for malaria fever?")).toBe("clinical");
    expect(replyKey("hello")).toBe("demo.wa.fallback");
  });
});
