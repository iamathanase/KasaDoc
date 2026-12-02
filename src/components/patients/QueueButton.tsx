"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardCheck, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkInPatient, setQueueStatus } from "@/lib/api/clinical";
import { queueOptions } from "@/lib/api/queries";
import { useT } from "@/lib/i18n";

/** Shows and moves this patient's place in today's hospital queue. */
export function QueueButton({ patientId }: { patientId: string }) {
  const { tr } = useT();
  const qc = useQueryClient();
  const { data } = useQuery(queueOptions());
  const entry = data?.find((e) => e.patientId === patientId && e.status !== "done");

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } finally {
      await qc.invalidateQueries({ queryKey: ["queue"] });
    }
  };

  if (!entry) {
    return (
      <Button variant="outline" size="sm" onClick={() => run(() => checkInPatient(patientId, ""))}>
        <ClipboardCheck />
        {tr("Add to queue")}
      </Button>
    );
  }
  if (entry.status === "waiting") {
    return (
      <Button size="sm" onClick={() => run(() => setQueueStatus(entry.id, "in_consult"))}>
        <Play />
        {tr("Admit & Treat")}
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-primary">
        {tr("In Care")}
      </span>
      <Button
        size="sm"
        variant="outline"
        onClick={() => run(() => setQueueStatus(entry.id, "done"))}
      >
        <Check />
        {tr("Mark Treated")}
      </Button>
    </div>
  );
}
