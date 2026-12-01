"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ExternalLink, Globe, Loader2, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchDiseaseKnowledge } from "@/lib/api/clinical-intel";
import { useT } from "@/lib/i18n";

const QUICK_DISEASES = [
  "Malaria",
  "Typhoid fever",
  "Buruli ulcer",
  "Sickle cell disease",
  "Hypertension",
  "Pre-eclampsia",
  "Diabetes mellitus",
  "Tuberculosis",
];

export function DiseaseIntelPanel({
  initialQuery = "",
  compact = false,
  onInsertIcd,
}: {
  initialQuery?: string;
  compact?: boolean;
  onInsertIcd?: (code: string, label: string) => void;
}) {
  const { tr } = useT();
  const [input, setInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);

  const query = useQuery({
    queryKey: ["universal-disease", activeQuery.toLowerCase()],
    queryFn: () => fetchDiseaseKnowledge(activeQuery, "direct"),
    enabled: !!activeQuery.trim(),
    staleTime: 1000 * 60 * 30,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (input.trim()) setActiveQuery(input.trim());
  };

  const profiles = query.data?.profiles ?? [];

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="flex gap-1.5">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={tr("Search any disease in the world (e.g. Lassa fever, Asthma, Lupus)…")}
          className={compact ? "h-8 text-xs" : "h-10 text-sm"}
        />
        <Button
          type="submit"
          size={compact ? "sm" : "default"}
          variant="outline"
          disabled={!input.trim()}
        >
          <Search className="size-3.5" />
          {!compact && tr("Explore")}
        </Button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {(compact ? QUICK_DISEASES.slice(0, 5) : QUICK_DISEASES).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => {
              setInput(d);
              setActiveQuery(d);
            }}
            className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground"
          >
            {d}
          </button>
        ))}
      </div>

      {query.isFetching && (
        <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin text-primary" />
          {tr("Learning from NIH MedlinePlus, ICD-10-CM, Wikipedia Medical & OpenAlex…")}
        </div>
      )}

      {query.error && (
        <p className="text-xs text-danger-strong">
          {query.error instanceof Error ? query.error.message : tr("Disease lookup failed.")}
        </p>
      )}

      {profiles.map((p) => (
        <div key={p.query} className="space-y-3 rounded-xl border border-border bg-card p-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Globe className="size-4 text-primary" />
                {p.title}
              </h3>
              <div className="mt-1 flex flex-wrap gap-1">
                {p.sources.map((s) => (
                  <span
                    key={s}
                    className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {p.medlinePlusUrl && (
                <a
                  href={p.medlinePlusUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  MedlinePlus <ExternalLink className="size-3" />
                </a>
              )}
              {p.wikipediaUrl && (
                <a
                  href={p.wikipediaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  Reference <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          </div>

          {p.summary && (
            <p className="text-xs leading-relaxed text-foreground/90">{p.summary}</p>
          )}

          {p.icd10Codes.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr("ICD-10-CM Codes")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {p.icd10Codes.slice(0, 5).map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => onInsertIcd?.(c.code, c.label)}
                    disabled={!onInsertIcd}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/70 px-2 py-0.5 text-[11px] transition-colors enabled:hover:border-primary/40 enabled:hover:bg-accent"
                    title={onInsertIcd ? tr("Click to insert into Assessment") : c.label}
                  >
                    <span className="font-mono font-semibold text-primary">{c.code}</span>
                    <span className="max-w-[180px] truncate">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {p.relatedConditions.length > 1 && (
            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr("Related Conditions")}
              </p>
              <p className="text-xs text-muted-foreground">
                {p.relatedConditions.slice(0, 5).join(" · ")}
              </p>
            </div>
          )}

          {p.evidence.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <BookOpen className="size-3" /> {tr("Recent Clinical Literature")}
              </p>
              <ul className="space-y-1.5">
                {p.evidence.slice(0, compact ? 2 : 4).map((a) => (
                  <li key={a.id} className="text-xs">
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1 font-medium text-foreground hover:text-primary"
                    >
                      <span className="flex-1">{a.title}</span>
                      <ExternalLink className="mt-0.5 size-3 shrink-0 opacity-60" />
                    </a>
                    <span className="block text-[11px] text-muted-foreground">
                      {a.journal} {a.year && `(${a.year})`} · {a.citedByCount} {tr("citations")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ))}

      {!activeQuery && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" />
          {tr("Search or tap any condition above to pull live global clinical data.")}
        </p>
      )}
    </div>
  );
}
