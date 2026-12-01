import { useT } from "@/lib/i18n";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ClipboardCheck, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkInPatient, setQueueStatus } from "@/lib/clinical.functions";
import { queueOptions } from "@/lib/clinical.queries";

/** Shows and moves this patient's place in today's queue. */
export function QueueButton({ patientId }: { patientId: string }) {
  const { tr } = useT();
  const qc = useQueryClient(); const { data } = useQuery(queueOptions());
  const checkIn = useServerFn(checkInPatient); const setStatus = useServerFn(setQueueStatus);
  const entry = data?.find((e) => e.patientId === patientId && e.status !== "done");
  const run = async (fn: () => Promise<unknown>) => { try { await fn(); } finally { await qc.invalidateQueries({ queryKey: ["queue"] }); } };
  if (!entry) return <Button variant="outline" size="sm" onClick={() => run(() => checkIn({ data: { patientId, reason: "" } }))}><ClipboardCheck />{tr("Check in")}</Button>;
  if (entry.status === "waiting") return <Button size="sm" onClick={() => run(() => setStatus({ data: { id: entry.id, status: "in_consult" } }))}><Play />{tr("Start visit")}</Button>;
  return <span className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-primary">{tr("In consultation")}</span>;
}
