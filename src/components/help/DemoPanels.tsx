"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { classifySupportTopic } from "@/lib/help/support";
import { useT } from "@/lib/i18n";

export function replyKey(text: string): string {
  const topic = classifySupportTopic(text);
  if (topic === "records") return "demo.wa.records";
  if (topic === "transfer") return "demo.wa.transfer";
  if (topic === "code") return "demo.wa.code";
  return "demo.wa.fallback";
}

type ChatMsg = {
  from: "me" | "assistant";
  text: string;
  at: string;
  citations?: Array<{ label: string; url: string }>;
  source?: string;
};

const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Real KasaDoc support & live clinical-reference assistant backed by /api/help/chat. */
export function WhatsAppDemo({ realLink }: { realLink: string }) {
  const { tr } = useT();
  const [msgs, setMsgs] = useState<ChatMsg[]>([
    {
      from: "assistant",
      text: tr(
        "Hello! Ask me about KasaDoc accounts, 6-digit portal access, FHIR hospital transfers, or any disease, ICD-10 code, or medication worldwide.",
      ),
      at: now(),
    },
  ]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [msgs, busy]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const v = text.trim().slice(0, 600);
    if (!v || busy) return;
    setMsgs((m) => [...m, { from: "me", text: v, at: now() }]);
    setText("");
    setBusy(true);
    try {
      const r = await fetch("/api/help/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: v }),
      });
      const data = (await r.json()) as {
        reply?: string;
        citations?: Array<{ label: string; url: string }>;
        source?: string;
        error?: string;
      };
      setMsgs((m) => [
        ...m,
        {
          from: "assistant",
          text: data.reply || data.error || tr("Support assistant could not reply right now."),
          citations: data.citations,
          source: data.source,
          at: now(),
        },
      ]);
    } catch {
      setMsgs((m) => [
        ...m,
        {
          from: "assistant",
          text: tr("Network error reaching the support assistant. Please try again."),
          at: now(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-primary px-4 py-3 text-primary-foreground">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <MessageCircle className="size-4" />
          {tr("Live KasaDoc & Clinical Support")}
        </p>
        {realLink && (
          <a
            href={realLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs underline"
          >
            {tr("Open WhatsApp")}
            <ExternalLink className="size-3" />
          </a>
        )}
      </div>

      <div className="h-80 space-y-3 overflow-y-auto bg-secondary/40 px-3.5 py-3">
        {msgs.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.from === "me" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                m.from === "me"
                  ? "rounded-br-sm bg-primary text-primary-foreground"
                  : "rounded-bl-sm border border-border bg-card text-foreground"
              }`}
            >
              <p className="whitespace-pre-wrap break-words leading-relaxed">{m.text}</p>
              {m.citations && m.citations.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border pt-2">
                  {m.citations.map((c) =>
                    c.url.startsWith("/") ? (
                      <Link
                        key={c.url}
                        href={c.url}
                        className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-primary hover:underline"
                      >
                        {c.label}
                      </Link>
                    ) : (
                      <a
                        key={c.url}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-primary hover:underline"
                      >
                        {c.label}
                        <ExternalLink className="size-2.5" />
                      </a>
                    ),
                  )}
                </div>
              )}
              <p className="mt-1 text-right text-[10px] opacity-60">{m.at}</p>
            </div>
          </div>
        ))}
        {busy && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin text-primary" />
            {tr("Checking live clinical & platform sources…")}
          </div>
        )}
        <div ref={end} />
      </div>

      <form onSubmit={send} className="flex gap-2 border-t border-border p-2.5">
        <Input
          aria-label={tr("Ask about KasaDoc, sign-in, diseases, or drugs")}
          placeholder={tr("Ask about sign-in, portal 2FA, malaria, typhoid, amoxicillin…")}
          value={text}
          maxLength={600}
          onChange={(e) => setText(e.target.value)}
          className="h-10"
        />
        <Button
          size="icon"
          className="size-10 shrink-0 rounded-full"
          aria-label={tr("Send")}
          disabled={!text.trim() || busy}
        >
          <Send className="size-4" />
        </Button>
      </form>
    </section>
  );
}

/** Live service diagnostics & real authentication / 2FA status card. */
export function SmsCodeDemo() {
  const { tr } = useT();
  const statusQuery = useQuery({
    queryKey: ["help-system-status"],
    queryFn: async () => {
      const r = await fetch("/api/help/status");
      if (!r.ok) throw new Error("Could not check system status.");
      return (await r.json()) as {
        checkedAt: string;
        services: Array<{ id: string; name: string; ok: boolean; status: number; latencyMs: number }>;
      };
    },
    staleTime: 60000,
  });

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <Activity className="size-4 text-primary" />
            {tr("Live System & API Status")}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {tr("Real-time checks across auth, clinical terminology, FDA & literature APIs.")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void statusQuery.refetch()}
          disabled={statusQuery.isFetching}
          className="h-8 gap-1.5 text-xs"
        >
          <RefreshCw className={`size-3.5 ${statusQuery.isFetching ? "animate-spin" : ""}`} />
          {tr("Refresh")}
        </Button>
      </div>

      {statusQuery.isLoading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          {tr("Checking connected services…")}
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {(statusQuery.data?.services ?? []).map((svc) => (
            <li key={svc.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="flex items-center gap-2 min-w-0">
                {svc.ok ? (
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                ) : (
                  <XCircle className="size-4 shrink-0 text-warning" />
                )}
                <span className="truncate">{svc.name}</span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {svc.ok
                  ? svc.latencyMs > 0
                    ? `${svc.latencyMs} ms`
                    : tr("Configured")
                  : svc.id === "openai"
                    ? tr("Optional (fallback active)")
                    : tr("Unavailable")}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 rounded-xl border border-border bg-secondary/40 p-3.5 text-xs text-muted-foreground">
        <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-foreground">
          <ShieldCheck className="size-4 text-primary" />
          {tr("Need Patient 2FA or Password Reset?")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
            <Link href="/portal">{tr("Patient Portal (TOTP 2FA)")}</Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
            <Link href="/auth">{tr("Clinician Sign-in / Reset")}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
