import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LifeBuoy, MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAccountSession } from "./__root";
import { useT, LanguageSwitcher } from "@/lib/i18n";
import { SmsCodeDemo, WhatsAppDemo } from "@/components/help/DemoPanels";
import { listMyRequests, submitRequest, supportRequestSchema } from "@/lib/portal.functions";

export const Route = createFileRoute("/help")({ head: () => ({ meta: [{ title: "Help center — KasaDoc" }, { name: "description", content: "Answers, support requests and WhatsApp help for KasaDoc patients and clinicians." }, { property: "og:title", content: "Help center — KasaDoc" }, { property: "og:description", content: "Get help with KasaDoc." }] }), component: HelpCenter });

const WHATSAPP_NUMBER = "250787936076";
const faqKeys = [1, 2, 3, 4] as const;
const categories = ["records", "access", "billing", "technical", "other"] as const;

function HelpCenter() {
  const { t, tr } = useT(); const user = useAccountSession(); const queryClient = useQueryClient();
  const requests = useQuery({ queryKey: ["my-requests", user?.id], queryFn: () => listMyRequests(), enabled: !!user });
  const [category, setCategory] = useState<(typeof categories)[number]>("records"); const [subject, setSubject] = useState(""); const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [status, setStatus] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); const parsed = supportRequestSchema.safeParse({ category, subject, message });
    if (!parsed.success) { setError(t("help.missing")); return; }
    setBusy(true); setError(""); setStatus("");
    try { await submitRequest({ data: parsed.data }); setSubject(""); setMessage(""); setStatus(t("help.sent")); await queryClient.invalidateQueries({ queryKey: ["my-requests"] }); }
    catch (e) { setError(e instanceof Error ? e.message : tr("Request could not be sent.")); } finally { setBusy(false); }
  };
  const wa = WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello KasaDoc, I need help with")}` : "";
  return <main className="min-h-dvh bg-background">
    <header className="flex min-h-16 items-center justify-between gap-3 border-b border-border bg-card px-5 sm:px-8"><Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft className="size-4" />KasaDoc</Link><LanguageSwitcher /></header>
    <div className="mx-auto grid max-w-5xl gap-12 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section className="min-w-0"><div className="mb-8 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground"><LifeBuoy className="size-6" /></span><h1 className="text-2xl font-semibold">{t("help.title")}</h1></div>
        <div className="space-y-1">{faqKeys.map((n) => <details key={n} className="border-b border-border py-4"><summary className="cursor-pointer font-medium">{t(`help.faq${n}.q`)}</summary><p className="mt-3 text-sm text-muted-foreground">{t(`help.faq${n}.a`)}</p></details>)}</div>
        <div className="mt-8 flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/portal">{t("help.portal")}</Link></Button>{wa ? <Button asChild><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle />{t("help.whatsapp")}</a></Button> : <Button disabled><MessageCircle />{tr("WhatsApp coming soon")}</Button>}</div>
      </section>
      <section className="min-w-0"><h2 className="mb-4 font-semibold">{t("help.send")}</h2>
        {!user ? <p className="text-sm text-muted-foreground">{t("help.signinToSend")} <Link to="/portal" className="underline">{t("help.patientSignin")}</Link> · <Link to="/auth" className="underline">{t("help.clinicianSignin")}</Link></p> :
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2"><Label htmlFor="req-cat">{t("help.topic")}</Label><select id="req-cat" value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm">{categories.map((v) => <option key={v} value={v}>{t(`cat.${v}`)}</option>)}</select></div>
            <div className="space-y-2"><Label htmlFor="req-subject">{t("help.subject")}</Label><Input id="req-subject" maxLength={160} value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="req-msg">{t("help.message")}</Label><Textarea id="req-msg" maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} className="min-h-32" /><p className="text-xs text-muted-foreground">{t("help.noMedical")}</p></div>
            {error && <p role="alert" className="text-sm text-danger-strong">{tr(error)}</p>}{status && <p role="status" className="text-sm text-success-strong">{status}</p>}
            <Button disabled={busy}><Send />{busy ? t("help.sending") : t("help.sendBtn")}</Button>
          </form>}
        {user && <div className="mt-8"><h3 className="mb-3 text-sm font-semibold">{t("help.yours")}</h3>{requests.data?.length ? requests.data.map((r) => <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border py-3 text-sm"><span className="truncate">{r.subject}</span><span className="text-xs capitalize text-muted-foreground">{r.status.replace("_", " ")}</span></div>) : <p className="text-sm text-muted-foreground">{tr("No requests yet.")}</p>}</div>}
      </section>
    </div>
    <div className="mx-auto grid max-w-5xl gap-6 px-5 pb-14 sm:px-8 lg:grid-cols-2"><WhatsAppDemo realLink={wa} /><SmsCodeDemo /></div>
  </main>;
}
