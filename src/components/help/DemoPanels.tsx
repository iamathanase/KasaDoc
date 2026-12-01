import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCheck, MessageCircle, MessageSquareText, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT, type TKey } from "@/lib/i18n";

function DemoBadge() { const { t } = useT(); return <p className="mb-4 inline-flex rounded-full bg-warning/15 px-3 py-1 text-xs font-medium text-warning-strong">{t("demo.badge")}</p>; }

/** Simulated phone sign-in: the "text message" is shown on screen instead of being sent. */
export function SmsCodeDemo() {
  const { t } = useT();
  const [phone, setPhone] = useState(""); const [sent, setSent] = useState<string | null>(null); const [code, setCode] = useState("");
  const [result, setResult] = useState<"ok" | "bad" | "badPhone" | null>(null);
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\+\d[\d\s]{7,16}$/.test(phone.trim())) { setResult("badPhone"); return; }
    const c = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 1000000).padStart(6, "0");
    setSent(c); setCode(""); setResult(null);
  };
  const verify = (e: FormEvent) => { e.preventDefault(); setResult(code === sent ? "ok" : "bad"); };
  return <section className="rounded-2xl border border-border bg-card p-5">
    <h2 className="mb-2 flex items-center gap-2 font-semibold"><Smartphone className="size-4 text-primary" />{t("demo.sms.title")}</h2><DemoBadge />
    {!sent ? <form onSubmit={send} className="space-y-3"><div className="space-y-2"><Label htmlFor="demo-phone">{t("demo.sms.phone")}</Label><Input id="demo-phone" type="tel" inputMode="tel" placeholder="+233 24 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11" /></div><Button className="h-11 w-full">{t("demo.sms.send")}</Button></form>
      : <div className="space-y-4">
        <div aria-live="polite" className="rounded-2xl bg-dock p-4 text-dock-foreground shadow-lg"><p className="mb-1 flex items-center gap-2 text-xs opacity-70"><MessageSquareText className="size-3.5" />{t("demo.sms.inbox")} · {phone}</p><p className="text-sm">{t("demo.sms.text")} <span className="font-mono text-lg font-bold tracking-widest">{sent}</span></p></div>
        <form onSubmit={verify} className="space-y-3"><div className="space-y-2"><Label htmlFor="demo-code">{t("demo.sms.code")}</Label><Input id="demo-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="h-12 text-center font-mono text-xl tracking-[0.5em]" /></div><Button disabled={code.length !== 6} className="h-11 w-full">{t("demo.sms.verify")}</Button></form>
        <Button type="button" variant="link" className="px-0" onClick={() => { setSent(null); setResult(null); }}>{t("demo.sms.resend")}</Button>
      </div>}
    {result && <p role={result === "ok" ? "status" : "alert"} className={`mt-3 text-sm ${result === "ok" ? "text-success-strong" : "text-danger-strong"}`}>{t(`demo.sms.${result}` as TKey)}</p>}
  </section>;
}

type Msg = { from: "me" | "bot"; key?: TKey; text?: string; at: string };
const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export function replyKey(text: string): TKey {
  const s = text.toLowerCase();
  if (/record|history|dossier|historique|nkrataa|abakɔsɛm/.test(s)) return "demo.wa.records";
  if (/transfer|hospital|hôpital|ayaresabea|soma/.test(s)) return "demo.wa.transfer";
  if (/code|kɔd|sign|connexion/.test(s)) return "demo.wa.code";
  if (/appoint|rendez|nhyiamu|book/.test(s)) return "demo.wa.appointment";
  return "demo.wa.fallback";
}

/** Simulated two-way WhatsApp chat with an automatic assistant. */
export function WhatsAppDemo({ realLink }: { realLink: string }) {
  const { t } = useT();
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "bot", key: "demo.wa.hello", at: now() }]);
  const [text, setText] = useState(""); const [typing, setTyping] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs, typing]);
  const send = (e: FormEvent) => {
    e.preventDefault(); const v = text.trim().slice(0, 500); if (!v || typing) return;
    setMsgs((m) => [...m, { from: "me", text: v, at: now() }]); setText(""); setTyping(true);
    window.setTimeout(() => { setMsgs((m) => [...m, { from: "bot", key: replyKey(v), at: now() }]); setTyping(false); }, 900);
  };
  return <section className="overflow-hidden rounded-2xl border border-border bg-card">
    <div className="flex items-center justify-between gap-3 bg-[#075e54] px-4 py-3 text-white"><p className="flex items-center gap-2 text-sm font-semibold"><MessageCircle className="size-4" />{t("demo.wa.title")}</p><a href={realLink} target="_blank" rel="noopener noreferrer" className="text-xs underline">{t("demo.wa.real")}</a></div>
    <div className="px-4 pt-3"><DemoBadge /></div>
    <div className="h-72 space-y-2 overflow-y-auto bg-[#ece5dd] px-3 py-3">
      {msgs.map((m, i) => <div key={i} className={`flex ${m.from === "me" ? "justify-end" : "justify-start"}`}><div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm text-[#111] shadow-sm ${m.from === "me" ? "bg-[#dcf8c6]" : "bg-white"}`}><p className="whitespace-pre-wrap break-words">{m.key ? t(m.key) : m.text}</p><p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-black/50">{m.at}{m.from === "me" && <CheckCheck className="size-3 text-sky-600" />}</p></div></div>)}
      {typing && <div className="w-16 rounded-lg bg-white px-3 py-2 text-sm text-black/50">•••</div>}
      <div ref={end} />
    </div>
    <form onSubmit={send} className="flex gap-2 border-t border-border p-2"><Input aria-label={t("demo.wa.placeholder")} placeholder={t("demo.wa.placeholder")} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} className="h-11" /><Button size="icon" className="size-11 shrink-0 rounded-full" aria-label="Send" disabled={!text.trim() || typing}><Send /></Button></form>
  </section>;
}
