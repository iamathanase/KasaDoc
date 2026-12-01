"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Check,
  Copy,
  Download,
  FilePenLine,
  Link2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Icd10Search } from "@/components/clinical/Icd10Search";
import { Button } from "@/components/ui/button";
import { CLINICIAN } from "@/lib/consultation/data";
import { allMeds, useKasa } from "@/lib/consultation/store";
import type { SoapSection } from "@/lib/consultation/types";
import { downloadText } from "@/lib/download";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const SECTIONS: { key: SoapSection; title: string }[] = [
  { key: "S", title: "Subjective" },
  { key: "O", title: "Objective" },
  { key: "A", title: "Assessment" },
  { key: "P", title: "Plan" },
];

export function SoapEditor({
  highlight,
  onTrace,
}: {
  highlight: string | null;
  onTrace: (id: string | null) => void;
}) {
  const { tr } = useT();
  const { patient, record, dispatch } = useKasa();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [addingSection, setAddingSection] = useState<SoapSection | null>(null);
  const [newText, setNewText] = useState("");
  const [copied, setCopied] = useState(false);
  const signed = record.phase === "signed";

  const formatNoteText = () => {
    const soapText = SECTIONS.map((sec) => {
      const items = (record.soap ?? []).filter((s) => s.section === sec.key);
      const body = items.length ? items.map((s) => `- ${s.text}`).join("\n") : "- Not documented";
      return `${sec.title.toUpperCase()}\n${body}`;
    }).join("\n\n");
    const meds = allMeds(patient.id)
      .filter((m) => record.selectedMeds.includes(m.id))
      .map((m) => m.drug);
    return [
      `KasaDoc Clinical Note — ${patient.name} (${patient.upid})`,
      `Clinician: ${CLINICIAN.name} (${CLINICIAN.credential})`,
      "",
      soapText,
      meds.length ? `\nPRESCRIPTIONS\n${meds.map((m) => `- ${m}`).join("\n")}` : "",
      record.labs.length ? `\nLABS\n${record.labs.map((l) => `- ${l}`).join("\n")}` : "",
      record.imaging.length
        ? `\nIMAGING\n${record.imaging.map((i) => `- ${i}`).join("\n")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(formatNoteText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* Clipboard unavailable */
    }
  };

  const submitAdd = (sec: SoapSection) => {
    if (newText.trim()) {
      dispatch({ type: "ADD_SOAP", section: sec, text: newText.trim() });
    }
    setNewText("");
    setAddingSection(null);
  };

  return (
    <section className="kasa-panel flex min-h-0 flex-col bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-1 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">{tr("SOAP note")}</h2>
          {record.soap &&
            (signed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-semibold text-success-strong">
                <BadgeCheck className="size-3.5" /> {tr("Verified")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning-strong">
                <Sparkles className="size-3.5" /> {tr("AI Draft — Unverified")}
              </span>
            ))}
        </div>
        {record.soap && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={copySummary}
              title={tr("Copy clinical note")}
            >
              {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              {copied ? tr("Copied") : tr("Copy")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() =>
                downloadText(
                  formatNoteText(),
                  `kasadoc-${patient.id}-note.txt`,
                )
              }
              title={tr("Export clinical note")}
            >
              <Download className="size-3.5" />
              {tr("Export")}
            </Button>
          </div>
        )}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-1 py-5">
        {!record.soap && (
          <div className="flex h-full flex-col items-center justify-center py-12 text-center">
            <FilePenLine className="mb-3 size-9 text-primary/50" />
            <p className="text-sm font-medium text-muted-foreground">
              {record.phase === "synthesizing" ? tr("Preparing clinical note…") : tr("No draft yet")}
            </p>
            {record.phase === "idle" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => setAddingSection("S")}
              >
                <Plus className="size-3.5" />
                {tr("Write manual note")}
              </Button>
            )}
          </div>
        )}
        {(record.soap || addingSection) &&
          SECTIONS.map((sec) => {
            const items = (record.soap ?? []).filter((s) => s.section === sec.key);
            return (
              <div
                key={sec.key}
                className={cn("border-b pb-4", signed ? "border-success/25" : "border-border")}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded bg-accent text-xs font-bold text-accent-foreground">
                      {sec.key}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {tr(sec.title)}
                    </span>
                  </div>
                  {!signed && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-primary"
                      onClick={() => {
                        setAddingSection(sec.key);
                        setNewText("");
                      }}
                    >
                      <Plus className="size-3" />
                      {tr("Add")}
                    </Button>
                  )}
                </div>
                <ul className="space-y-1">
                  {items.map((item) => (
                    <li key={item.id}>
                      {editing === item.id ? (
                        <input
                          autoFocus
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onBlur={() => {
                            if (draft.trim() && draft !== item.text) {
                              dispatch({
                                type: "EDIT_SOAP",
                                itemId: item.id,
                                text: draft.trim(),
                              });
                            }
                            setEditing(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") e.currentTarget.blur();
                            if (e.key === "Escape") setEditing(null);
                          }}
                          aria-label={tr("Edit note line")}
                          className="w-full rounded-lg border border-primary bg-card px-2 py-1 text-sm outline-hidden"
                        />
                      ) : (
                        <div
                          className={cn(
                            "group flex items-start gap-1.5 rounded-lg px-1 py-1 text-sm transition-colors",
                            highlight && highlight === item.sourceId
                              ? "bg-warning/15"
                              : "hover:bg-secondary",
                          )}
                          onMouseEnter={() => item.sourceId && onTrace(item.sourceId)}
                          onMouseLeave={() => onTrace(null)}
                        >
                          <Button
                            variant="ghost"
                            onClick={() => item.sourceId && onTrace(item.sourceId)}
                            className="h-auto min-w-0 flex-1 whitespace-normal p-0 text-left font-normal"
                            title={item.sourceId ? tr("Show source in transcript") : undefined}
                          >
                            {item.text}
                            {record.editedIds.includes(item.id) && (
                              <span className="ml-1.5 text-[10px] font-semibold text-primary">
                                {tr("edited")}
                              </span>
                            )}
                          </Button>
                          {item.sourceId && (
                            <Link2
                              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                              aria-hidden
                            />
                          )}
                          {!signed && (
                            <div className="flex shrink-0 items-center opacity-70 group-hover:opacity-100">
                              <Button
                                variant="ghost"
                                onClick={() => {
                                  setEditing(item.id);
                                  setDraft(item.text);
                                }}
                                aria-label={tr("Edit: {text}", { text: item.text })}
                                title={tr("Edit note line")}
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-primary"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                onClick={() => dispatch({ type: "DELETE_SOAP", itemId: item.id })}
                                aria-label={tr("Remove note line")}
                                title={tr("Remove note line")}
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-danger-strong"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                  {addingSection === sec.key && !signed && (
                    <li className="pt-1">
                      <input
                        autoFocus
                        value={newText}
                        placeholder={tr("Add clinical detail…")}
                        onChange={(e) => setNewText(e.target.value)}
                        onBlur={() => submitAdd(sec.key)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            submitAdd(sec.key);
                          }
                          if (e.key === "Escape") {
                            setNewText("");
                            setAddingSection(null);
                          }
                        }}
                        className="w-full rounded-lg border border-primary bg-card px-2.5 py-1.5 text-sm outline-hidden"
                      />
                    </li>
                  )}
                </ul>
              </div>
            );
          })}
        {signed && record.signedAt && (
          <p className="text-xs text-success-strong">
            {tr("Signed by {name}", { name: CLINICIAN.name })} · {CLINICIAN.credential} ·{" "}
            <span className="tabular-nums">{new Date(record.signedAt).toLocaleString()}</span>
          </p>
        )}
        {!signed && (
          <div className="pt-2">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tr("Insert NIH ICD-10-CM code into Assessment")}
            </p>
            <Icd10Search
              onSelect={(match) =>
                dispatch({
                  type: "ADD_SOAP",
                  section: "A",
                  text: `${match.code} — ${match.label}`,
                })
              }
            />
          </div>
        )}
      </div>
    </section>
  );
}
