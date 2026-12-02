"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ExternalLink, Loader2, MessageCircle, Send } from "lucide-react";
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
        "Hello! Ask me about managing hospital queues, admissions, AI English transcription from Twi/French, FHIR transfers, or any disease or medication worldwide.",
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
          {tr("KasaDoc Clinical & Staff Support")}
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
            {tr("Preparing reply…")}
          </div>
        )}
        <div ref={end} />
      </div>

      <form onSubmit={send} className="flex gap-2 border-t border-border p-2.5">
        <Input
          aria-label={tr("Ask about KasaDoc, sign-in, diseases, or drugs")}
          placeholder={tr("Ask about queues, AI transcription, malaria, amoxicillin…")}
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
