"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Play, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setQueueStatus } from "@/lib/api/clinical";
import { queueOptions } from "@/lib/api/queries";
import { minutesWaiting } from "@/lib/clinical/schemas";
import { useT } from "@/lib/i18n";

const LABEL = { waiting: "Waiting", in_consult: "Admitted / In Care", done: "Treated" } as const;

/** Hospital clinic queue with live wait times and one-click admit & treat actions. */
export function QueuePanel() {
  const { tr } = useT();
  const { data = [], isLoading } = useQuery(queueOptions());
  const qc = useQueryClient();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const waiting = data.filter((e) => e.status === "waiting");
  const active = data.filter((e) => e.status === "in_consult");
  const done = data.filter((e) => e.status === "done");
  const avg = waiting.length
    ? Math.round(waiting.reduce((a, e) => a + minutesWaiting(e.checkedInAt, now), 0) / waiting.length)
    : 0;

  const move = async (id: string, status: "waiting" | "in_consult" | "done", patientId: string) => {
    setBusyId(id);
    try {
      await setQueueStatus(id, status);
      await qc.invalidateQueries({ queryKey: ["queue"] });
      if (status === "in_consult") {
        router.push(`/patients/${patientId}`);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mb-8 rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-lg font-semibold">{tr("Today's Hospital Queue")}</h2>
          <p className="text-xs text-muted-foreground">
            {tr("Admit arriving patients, start consultations, and track treatment in one view.")}
          </p>
        </div>
        <dl className="flex flex-wrap gap-5 text-center">
          <div>
            <dt className="text-xs text-muted-foreground">{tr("Waiting")}</dt>
            <dd className="text-xl font-semibold tabular-nums">{waiting.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{tr("In Care")}</dt>
            <dd className="text-xl font-semibold tabular-nums text-primary">{active.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{tr("Avg wait")}</dt>
            <dd className="text-xl font-semibold tabular-nums">{avg}m</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{tr("Treated")}</dt>
            <dd className="text-xl font-semibold tabular-nums text-success-strong">{done.length}</dd>
          </div>
        </dl>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">{tr("Loading…")}</p>
      ) : data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {tr("No patients queued yet today. Click '+ Queue' next to any patient or admit a new patient.")}
        </p>
      ) : (
        <ol className="divide-y divide-border">
          {data.map((e) => {
            const mins = minutesWaiting(e.checkedInAt, now);
            const isBusy = busyId === e.id;
            return (
              <li
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/patients/${e.patientId}`}
                    className="block truncate font-medium hover:underline"
                  >
                    {e.name}
                  </Link>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="size-3 shrink-0" />
                    <span>{tr(LABEL[e.status])}</span>
                    {e.reason && <span>· {e.reason}</span>}
                    {e.status === "waiting" && (
                      <span className={mins >= 30 ? "font-semibold text-danger-strong" : ""}>
                        · {mins} min
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {e.status === "waiting" && (
                    <Button
                      size="sm"
                      disabled={isBusy}
                      onClick={() => move(e.id, "in_consult", e.patientId)}
                    >
                      <Play />
                      {tr("Admit & Treat")}
                    </Button>
                  )}
                  {e.status === "in_consult" && (
                    <>
                      <Button asChild size="sm" variant="default">
                        <Link href={`/patients/${e.patientId}`}>{tr("Open Chart")}</Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => move(e.id, "done", e.patientId)}
                      >
                        <Check />
                        {tr("Mark Treated")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        title={tr("Back to waiting")}
                        aria-label={tr("Back to waiting")}
                        onClick={() => move(e.id, "waiting", e.patientId)}
                      >
                        <Undo2 />
                      </Button>
                    </>
                  )}
                  {e.status === "done" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-1 text-xs font-medium text-success-strong">
                      <Check className="size-3" />
                      {tr("Treated")}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
