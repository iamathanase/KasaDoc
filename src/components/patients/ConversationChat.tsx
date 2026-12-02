"use client";

import { useEffect, useRef, useState } from "react";
import { MessageSquareText, Pencil, Send, Stethoscope, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  appendDialogueText,
  formatSpeakerPrefix,
  parseDialogueTurns,
  type DialogueSpeaker,
} from "@/lib/clinical/dialogue";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface ConversationChatProps {
  value: string;
  onChange?: (nextValue: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
}

/** WhatsApp-style two-sided consultation conversation between Doctor/Nurse and Patient. */
export function ConversationChat({
  value,
  onChange,
  disabled = false,
  readOnly = false,
}: ConversationChatProps) {
  const { tr } = useT();
  const [editRaw, setEditRaw] = useState(false);
  const [draftSpeaker, setDraftSpeaker] = useState<DialogueSpeaker>("patient");
  const [draftLine, setDraftLine] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const turns = parseDialogueTurns(value);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [turns.length]);

  const appendTurn = () => {
    const clean = draftLine.trim();
    if (!clean || !onChange || disabled) return;
    const formattedLine = `${formatSpeakerPrefix(draftSpeaker)}: ${clean}`;
    onChange(appendDialogueText(value, formattedLine).slice(0, 20000));
    setDraftLine("");
    setDraftSpeaker((prev) => (prev === "patient" ? "clinician" : "patient"));
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <MessageSquareText className="size-3.5 text-primary" />
          <span>{tr("Consultation Chat (Doctor / Nurse ↔ Patient)")}</span>
          {turns.length > 0 && (
            <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
              {turns.length}
            </span>
          )}
        </div>
        {!readOnly && onChange && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-xs"
            disabled={disabled}
            onClick={() => setEditRaw((v) => !v)}
          >
            <Pencil className="size-3" />
            {editRaw ? tr("Chat view") : tr("Edit text")}
          </Button>
        )}
      </div>

      {editRaw && !readOnly && onChange ? (
        <div className="p-3">
          <Textarea
            id="statements"
            aria-label={tr("Patient statements")}
            placeholder={"Doctor/Nurse: How are you feeling today?\nPatient: I have fever and chills."}
            value={value}
            maxLength={20000}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            className="min-h-44 bg-background font-sans text-sm"
          />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {tr("Prefix lines with Doctor/Nurse: or Patient: to display chat bubbles.")}
          </p>
        </div>
      ) : (
        <div
          className={cn(
            "space-y-3 overflow-y-auto bg-secondary/25 px-3.5 py-3.5",
            readOnly ? "max-h-72" : "min-h-44 max-h-80",
          )}
        >
          {turns.length === 0 ? (
            <div className="grid min-h-36 place-items-center text-center text-xs text-muted-foreground">
              <p className="max-w-xs">
                {tr(
                  "Press Record visit above to capture the conversation. Doctor/Nurse turns appear on the right and Patient turns on the left.",
                )}
              </p>
            </div>
          ) : (
            turns.map((turn) => {
              const isClinician = turn.speaker === "clinician";
              return (
                <div
                  key={turn.id}
                  className={cn("flex flex-col", isClinician ? "items-end" : "items-start")}
                >
                  <span className="mb-1 flex items-center gap-1 px-1 text-[11px] font-medium text-muted-foreground">
                    {isClinician ? (
                      <>
                        <span>{tr("Doctor / Nurse")}</span>
                        <Stethoscope className="size-3 text-primary" />
                      </>
                    ) : (
                      <>
                        <UserRound className="size-3 text-muted-foreground" />
                        <span>{tr("Patient")}</span>
                      </>
                    )}
                  </span>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-xs",
                      isClinician
                        ? "rounded-tr-sm bg-primary text-primary-foreground"
                        : "rounded-tl-sm border border-border bg-card text-foreground",
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words">{turn.text}</p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>
      )}

      {!readOnly && !editRaw && onChange && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-card p-2.5">
          <div
            role="group"
            aria-label={tr("Speaker")}
            className="inline-flex rounded-full border border-border bg-secondary/60 p-0.5 text-xs"
          >
            <button
              type="button"
              disabled={disabled}
              onClick={() => setDraftSpeaker("patient")}
              className={cn(
                "rounded-full px-2.5 py-1 font-medium transition-colors",
                draftSpeaker === "patient"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tr("Patient")}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setDraftSpeaker("clinician")}
              className={cn(
                "rounded-full px-2.5 py-1 font-medium transition-colors",
                draftSpeaker === "clinician"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tr("Doctor / Nurse")}
            </button>
          </div>
          <Input
            aria-label={tr("Add message as speaker")}
            placeholder={
              draftSpeaker === "clinician"
                ? tr("Add Doctor / Nurse reply (optional)…")
                : tr("Add Patient message (optional)…")
            }
            value={draftLine}
            disabled={disabled}
            maxLength={600}
            onChange={(e) => setDraftLine(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                appendTurn();
              }
            }}
            className="h-9 min-w-44 flex-1"
          />
          <Button
            type="button"
            size="icon"
            className="size-9 shrink-0 rounded-full"
            disabled={disabled || !draftLine.trim()}
            aria-label={tr("Add to conversation")}
            onClick={appendTurn}
          >
            <Send className="size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
