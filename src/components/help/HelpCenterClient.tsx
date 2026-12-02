"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LifeBuoy, MessageCircle, Send } from "lucide-react";
import { SmsCodeDemo, WhatsAppDemo } from "@/components/help/DemoPanels";
import { AppBottomNav } from "@/components/layout/AppBottomNav";
import { AppTopNav } from "@/components/layout/AppTopNav";
import { ClientOnly } from "@/components/providers/ClientOnly";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAccountSession } from "@/hooks/useAccountSession";
import { supportRequestSchema } from "@/lib/api/portal";
import { useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";

const WHATSAPP_NUMBER = "250787936076";
const faqKeys = [1, 2, 3, 4] as const;
const categories = ["records", "access", "billing", "technical", "other"] as const;
const LOCAL_TICKET_IDS_KEY = "kasadoc-support-ticket-ids";

interface SupportTicketItem {
  id: string;
  reference?: string;
  category: string;
  subject: string;
  status: string;
  created_at: string;
}

export function HelpCenterClient() {
  return (
    <ClientOnly>
      <HelpCenterContent />
    </ClientOnly>
  );
}

function HelpCenterContent() {
  const { t, tr } = useT();
  const user = useAccountSession();
  const queryClient = useQueryClient();
  const [localIds, setLocalIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_TICKET_IDS_KEY) ?? "[]");
      if (Array.isArray(parsed)) setLocalIds(parsed.filter((x) => typeof x === "string"));
    } catch {
      /* ignore */
    }
  }, []);

  const requests = useQuery({
    queryKey: ["help-requests", user?.id ?? "guest", localIds.join(",")],
    queryFn: async () => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
      const params = !token && localIds.length > 0 ? `?ids=${encodeURIComponent(localIds.join(","))}` : "";
      const r = await fetch(`/api/help/requests${params}`, { headers });
      if (!r.ok) return [] as SupportTicketItem[];
      const json = (await r.json()) as { requests?: SupportTicketItem[] };
      return json.requests ?? [];
    },
  });

  const [category, setCategory] = useState<(typeof categories)[number]>("records");
  const [contactEmail, setContactEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = supportRequestSchema.safeParse({ category, subject, message });
    if (!parsed.success) {
      setError(t("help.missing"));
      return;
    }
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch("/api/help/requests", {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...parsed.data,
          contactEmail: user ? "" : contactEmail.trim(),
        }),
      });
      const payload = (await res.json()) as { request?: SupportTicketItem; error?: string };
      if (!res.ok || !payload.request) {
        throw new Error(payload.error || "Request could not be sent.");
      }

      if (!token && payload.request.id) {
        const nextIds = [payload.request.id, ...localIds].slice(0, 20);
        setLocalIds(nextIds);
        try {
          localStorage.setItem(LOCAL_TICKET_IDS_KEY, JSON.stringify(nextIds));
        } catch {
          /* ignore */
        }
      }

      setSubject("");
      setMessage("");
      setStatus(
        payload.request.reference
          ? `${t("help.sent")} (${payload.request.reference})`
          : t("help.sent"),
      );
      await queryClient.invalidateQueries({ queryKey: ["help-requests"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Request could not be sent."));
    } finally {
      setBusy(false);
    }
  };

  const wa = WHATSAPP_NUMBER
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello KasaDoc, I need help with")}`
    : "";

  return (
    <main className="min-h-dvh bg-background pb-24 md:pb-12">
      <AppTopNav />
      <div className="mx-auto grid max-w-5xl gap-10 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section className="min-w-0">
          <div className="mb-6 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
              <LifeBuoy className="size-6" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold">{t("help.title")}</h1>
              <p className="text-xs text-muted-foreground">
                {tr("Real support tickets, live assistant, and WhatsApp clinician help.")}
              </p>
            </div>
          </div>
          <div className="space-y-1">
            {faqKeys.map((n) => (
              <details key={n} className="border-b border-border py-4">
                <summary className="cursor-pointer font-medium">{t(`help.faq${n}.q`)}</summary>
                <p className="mt-3 text-sm text-muted-foreground">{t(`help.faq${n}.a`)}</p>
              </details>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/patients">{tr("Queue & Patients")}</Link>
            </Button>
            {wa && (
              <Button asChild>
                <a href={wa} target="_blank" rel="noopener noreferrer">
                  <MessageCircle />
                  {t("help.whatsapp")}
                </a>
              </Button>
            )}
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-4 font-semibold">{t("help.send")}</h2>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="req-cat">{t("help.topic")}</Label>
              <select
                id="req-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as typeof category)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {categories.map((v) => (
                  <option key={v} value={v}>
                    {t(`cat.${v}`)}
                  </option>
                ))}
              </select>
            </div>
            {!user && (
              <div className="space-y-1.5">
                <Label htmlFor="req-email">{tr("Your email (for reply)")}</Label>
                <Input
                  id="req-email"
                  type="email"
                  maxLength={254}
                  placeholder="clinician@example.com"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="req-subject">{t("help.subject")}</Label>
              <Input
                id="req-subject"
                maxLength={160}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="req-msg">{t("help.message")}</Label>
              <Textarea
                id="req-msg"
                maxLength={4000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="min-h-28"
              />
              <p className="text-xs text-muted-foreground">{t("help.noMedical")}</p>
            </div>
            {error && (
              <p role="alert" className="text-sm text-danger-strong">
                {tr(error)}
              </p>
            )}
            {status && (
              <p role="status" className="text-sm text-success-strong">
                {status}
              </p>
            )}
            <Button disabled={busy} className="w-full">
              <Send />
              {busy ? t("help.sending") : t("help.sendBtn")}
            </Button>
          </form>

          <div className="mt-7 border-t border-border pt-5">
            <h3 className="mb-3 text-sm font-semibold">{t("help.yours")}</h3>
            {requests.data?.length ? (
              requests.data.map((r) => (
                <div
                  key={r.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-2.5 text-sm last:border-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.subject}</p>
                    {r.reference && (
                      <p className="font-mono text-[11px] text-muted-foreground">{r.reference}</p>
                    )}
                  </div>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs capitalize text-muted-foreground">
                    {r.status.replace("_", " ")}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">{tr("No requests yet.")}</p>
            )}
          </div>
        </section>
      </div>

      <div className="mx-auto grid max-w-5xl gap-6 px-4 pb-8 sm:px-8 lg:grid-cols-2">
        <WhatsAppDemo realLink={wa} />
        <SmsCodeDemo />
      </div>

      <AppBottomNav />
    </main>
  );
}
