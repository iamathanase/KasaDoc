"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Play, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setQueueStatus } from "@/lib/api/clinical";
import { queueOptions } from "@/lib/api/queries";
import { minutesWaiting } from "@/lib/clinical/schemas";
import { useT } from "@/lib/i18n";

const LABEL = { waiting: "Waiting", in_consult: "In consultation", done: "Done" } as const;

/** Today's clinic queue with live waiting times. */
export function QueuePanel() {
  const { tr } = useT();
  const { data = [], isLoading } = useQuery(queueOptions());
  const qc = useQueryClient();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const waiting = data.filter((e) => e.status === "waiting");
  const done = data.filter((e) => e.status === "done");
  const avg = waiting.length
    ? Math.round(waiting.reduce((a, e) => a + minutesWaiting(e.checkedInAt, now), 0) / waiting.length)
    : 0;

  const move = async (id: string, status: "waiting" | "in_consult", patientId: string) => {
    await setQueueStatus(id, status);
    await qc.invalidateQueries({ queryKey: ["queue"] });
    if (status === "in_consult") {
      router.push(`/patients/${patientId}`);
    }
  };

  return (
    <section className="mb-8 rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{tr("Today's queue")}</h2>
          <p className="text-xs text-muted-foreground">
            {tr('Open a patient and press "Check in" to add them.')}
          </p>
        </div>
        <dl className="flex gap-5 text-center">
          <div>
            <dt className="text-xs text-muted-foreground">{tr("Waiting")}</dt>
            <dd className="text-xl font-semibold">{waiting.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{tr("Avg wait")}</dt>
            <dd className="text-xl font-semibold">{avg}m</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{tr("Seen")}</dt>
            <dd className="text-xl font-semibold">{done.length}</dd>
          </div>
        </dl>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">{tr("Loading…")}</p>
      ) : data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{tr("No one checked in yet today.")}</p>
      ) : (
        <ol className="divide-y divide-border">
          {data.map((e) => {
            const mins = minutesWaiting(e.checkedInAt, now);
            return (
              <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                <div className="min-w-0">
                  <Link
                    href={`/patients/${e.patientId}`}
                    className="block truncate font-medium hover:underline"
                  >
                    {e.name}
                  </Link>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3" />
                    {tr(LABEL[e.status])}
                    {e.status === "waiting" && (
                      <span className={mins >= 30 ? "font-semibold text-danger-strong" : ""}>
                        {" "}
                        · {mins} min
                      </span>
                    )}
                  </p>
                </div>
                {e.status === "waiting" ? (
                  <Button size="sm" onClick={() => move(e.id, "in_consult", e.patientId)}>
                    <Play />
                    {tr("Start")}
                  </Button>
                ) : e.status === "in_consult" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => move(e.id, "waiting", e.patientId)}
                  >
                    <Undo2 />
                    {tr("Back to waiting")}
                  </Button>
                ) : (
                  <span className="text-xs text-success-strong">{tr("Seen")}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
