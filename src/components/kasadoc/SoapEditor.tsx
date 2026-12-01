import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { BadgeCheck, Link2, Pencil, Sparkles, FilePenLine } from "lucide-react";
import { CLINICIAN } from "@/lib/kasadoc-data";
import { useKasa } from "@/lib/kasadoc-store";
import type { SoapSection } from "@/lib/kasadoc-types";
import { cn } from "@/lib/utils";

const SECTIONS: { key: SoapSection; title: string }[] = [
  { key: "S", title: "Subjective" },
  { key: "O", title: "Objective" },
  { key: "A", title: "Assessment" },
  { key: "P", title: "Plan" },
];

export function SoapEditor({ highlight, onTrace }: { highlight: string | null; onTrace: (id: string | null) => void }) {
  const { tr } = useT();
  const { record, dispatch } = useKasa();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const signed = record.phase === "signed";

  return (
    <section className="kasa-panel flex min-h-0 flex-col bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-1 py-4">
        <h2 className="text-sm font-semibold">{tr("SOAP note")}</h2>
        {record.soap && (signed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-semibold text-success-strong"><BadgeCheck className="size-3.5" /> {tr("Verified")}</span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning-strong"><Sparkles className="size-3.5" /> {tr("AI Draft — Unverified")}</span>
        ))}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-1 py-5">
        {!record.soap && (
          <div className="flex h-full flex-col items-center justify-center py-16 text-center"><FilePenLine className="mb-4 size-9 text-primary/50" /><p className="text-sm font-medium text-muted-foreground">{record.phase === "synthesizing" ? tr("Preparing clinical note…") : tr("No draft yet")}</p></div>
        )}
        {record.soap && SECTIONS.map((sec) => (
          <div key={sec.key} className={cn("border-b pb-5", signed ? "border-success/25" : "border-border")}>
            <div className="mb-1.5 flex items-center gap-2">
              <span className="grid size-6 place-items-center rounded bg-accent text-xs font-bold text-accent-foreground">{sec.key}</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tr(sec.title)}</span>
            </div>
            <ul className="space-y-1">
              {record.soap?.filter((s) => s.section === sec.key).map((item) => (
                <li key={item.id}>
                  {editing === item.id ? (
                    <input
                      autoFocus
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => { if (draft.trim() && draft !== item.text) dispatch({ type: "EDIT_SOAP", itemId: item.id, text: draft.trim() }); setEditing(null); }}
                      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setEditing(null); }}
                      aria-label={tr("Edit note line")}
                      className="w-full rounded-lg border border-primary bg-card py-1 text-sm outline-hidden"
                    />
                  ) : (
                    <div
                      className={cn("group flex items-start gap-2 rounded-lg py-1 text-sm transition-colors", highlight === item.sourceId ? "bg-warning/15" : "hover:bg-secondary")}
                      onMouseEnter={() => onTrace(item.sourceId)}
                      onMouseLeave={() => onTrace(null)}
                    >
                      <Button variant="ghost" onClick={() => onTrace(item.sourceId)} className="h-auto min-w-0 flex-1 whitespace-normal p-0 text-left font-normal" title={tr("Show source in transcript")}>
                        {item.text}
                        {record.editedIds.includes(item.id) && <span className="ml-1.5 text-[10px] font-semibold text-primary">{tr("edited")}</span>}
                      </Button>
                      <Link2 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                      {!signed && (
                        <Button variant="ghost" onClick={() => { setEditing(item.id); setDraft(item.text); }} aria-label={tr("Edit: {text}", { text: item.text })} title={tr("Edit note line")} size="icon" className="shrink-0 text-muted-foreground hover:text-primary">
                          <Pencil className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {signed && record.signedAt && (
          <p className="text-xs text-success-strong">
            {tr("Signed by {name}", { name: CLINICIAN.name })} · {CLINICIAN.credential} · <span className="tabular-nums">{new Date(record.signedAt).toLocaleString()}</span>
          </p>
        )}
      </div>
    </section>
  );
}
