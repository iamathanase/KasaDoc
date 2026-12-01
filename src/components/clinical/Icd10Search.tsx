"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { fetchIcd10Matches } from "@/lib/api/clinical-intel";
import type { Icd10Match } from "@/lib/clinical/public-apis";
import { useT } from "@/lib/i18n";

export function Icd10Search({
  disabled = false,
  onSelect,
  placeholder = "Search real ICD-10-CM codes (e.g. malaria, hypertension)…",
}: {
  disabled?: boolean;
  onSelect: (match: Icd10Match) => void;
  placeholder?: string;
}) {
  const { tr } = useT();
  const [term, setTerm] = useState("");
  const trimmed = term.trim();

  const query = useQuery({
    queryKey: ["clinical-intel-icd10", trimmed.toLowerCase()],
    queryFn: () => fetchIcd10Matches(trimmed),
    enabled: trimmed.length >= 2 && !disabled,
    staleTime: 1000 * 60 * 30,
  });

  const results = query.data?.results ?? [];

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground" />
        <Input
          value={term}
          disabled={disabled}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={tr(placeholder)}
          maxLength={80}
          className="h-9 bg-card pl-8 pr-8 text-xs"
          aria-label={tr("Search ICD-10-CM codes")}
        />
        {query.isFetching && (
          <Loader2 className="absolute top-2.5 right-2.5 size-3.5 animate-spin text-primary" />
        )}
      </div>

      {trimmed.length >= 2 && results.length > 0 && (
        <ul className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border bg-card p-1.5 shadow-sm">
          {results.map((item) => (
            <li key={item.code}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onSelect(item);
                  setTerm("");
                }}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent"
              >
                <span className="min-w-0 truncate">
                  <span className="mr-1.5 font-mono font-semibold text-primary">{item.code}</span>
                  <span>{item.label}</span>
                </span>
                <Plus className="size-3.5 shrink-0 text-primary" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
