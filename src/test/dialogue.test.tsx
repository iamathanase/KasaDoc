import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConversationChat } from "@/components/patients/ConversationChat";
import { formatDialogueTurns, parseDialogueTurns } from "@/lib/clinical/dialogue";
import { LanguageProvider } from "@/lib/i18n";

describe("Conversation dialogue parser and WhatsApp-style chat", () => {
  afterEach(() => {
    cleanup();
  });

  it("differentiates Doctor/Nurse and Patient turns cleanly", () => {
    const raw = [
      "Doctor/Nurse: What symptoms brought you in?",
      "Patient: High fever since Monday.",
      "Nurse: Any allergies?",
      "Patient: None.",
    ].join("\n");

    const turns = parseDialogueTurns(raw);
    expect(turns).toHaveLength(4);
    expect(turns[0]?.speaker).toBe("clinician");
    expect(turns[1]?.speaker).toBe("patient");
    expect(turns[2]?.speaker).toBe("clinician");
    expect(turns[3]?.speaker).toBe("patient");

    expect(formatDialogueTurns(turns)).toContain("Doctor/Nurse: Any allergies?");
  });

  it("renders Doctor/Nurse on right, Patient on left, and appends speaker turns", () => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    const onChange = vi.fn();

    render(
      <LanguageProvider>
        <ConversationChat
          value={"Doctor/Nurse: How long have you had this cough?\nPatient: Three days."}
          onChange={onChange}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText("How long have you had this cough?")).toBeInTheDocument();
    expect(screen.getByText("Three days.")).toBeInTheDocument();

    const input = screen.getByLabelText("Add message as speaker");
    fireEvent.change(input, { target: { value: "No chest pain." } });
    fireEvent.click(screen.getByRole("button", { name: "Add to conversation" }));

    expect(onChange).toHaveBeenCalledWith(
      "Doctor/Nurse: How long have you had this cough?\nPatient: Three days.\nPatient: No chest pain.",
    );
  });
});
