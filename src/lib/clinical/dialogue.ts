export type DialogueSpeaker = "clinician" | "patient";

export interface DialogueTurn {
  id: string;
  speaker: DialogueSpeaker;
  label: string;
  text: string;
}

const CLINICIAN_PREFIX = /^(doctor\s*\/\s*nurse|doctor|nurse|clinician|provider|staff)\s*:\s*(.*)$/i;
const PATIENT_PREFIX = /^(patient|client|mother|father|guardian)\s*:\s*(.*)$/i;

export function speakerLabel(speaker: DialogueSpeaker): string {
  return speaker === "clinician" ? "Doctor / Nurse" : "Patient";
}

export function formatSpeakerPrefix(speaker: DialogueSpeaker): string {
  return speaker === "clinician" ? "Doctor/Nurse" : "Patient";
}

/** Parses stored consultation text into alternating Doctor/Nurse vs Patient turns. */
export function parseDialogueTurns(statements: string): DialogueTurn[] {
  const raw = statements.trim();
  if (!raw) return [];

  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const turns: DialogueTurn[] = [];

  for (const line of lines) {
    const clinMatch = line.match(CLINICIAN_PREFIX);
    if (clinMatch) {
      const content = (clinMatch[2] ?? "").trim();
      if (content) {
        turns.push({
          id: `turn-${turns.length}`,
          speaker: "clinician",
          label: speakerLabel("clinician"),
          text: content,
        });
      }
      continue;
    }

    const patMatch = line.match(PATIENT_PREFIX);
    if (patMatch) {
      const content = (patMatch[2] ?? "").trim();
      if (content) {
        turns.push({
          id: `turn-${turns.length}`,
          speaker: "patient",
          label: speakerLabel("patient"),
          text: content,
        });
      }
      continue;
    }

    // Continuation line or legacy unlabelled visit statement
    const prev = turns[turns.length - 1];
    if (prev) {
      prev.text = `${prev.text} ${line}`.trim();
    } else {
      turns.push({
        id: `turn-${turns.length}`,
        speaker: "patient",
        label: speakerLabel("patient"),
        text: line,
      });
    }
  }

  return turns;
}

/** Formats structured turns back into plain text for visit storage and SOAP drafting. */
export function formatDialogueTurns(
  turns: Array<{ speaker: DialogueSpeaker; text: string }>,
): string {
  return turns
    .map((turn) => ({
      speaker: turn.speaker,
      text: turn.text.replace(/\s+/g, " ").trim(),
    }))
    .filter((turn) => turn.text.length > 0)
    .map((turn) => `${formatSpeakerPrefix(turn.speaker)}: ${turn.text}`)
    .join("\n");
}

/** Appends new recorded or typed text to existing consultation statements cleanly. */
export function appendDialogueText(existing: string, incoming: string): string {
  const a = existing.trim();
  const b = incoming.trim();
  if (!a) return b;
  if (!b) return a;
  return `${a}\n${b}`;
}
