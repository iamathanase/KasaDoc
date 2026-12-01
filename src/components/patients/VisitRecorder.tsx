"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { transcribeVisitAudio } from "@/lib/api/clinical";
import { LANGUAGES, useT, type Lang } from "@/lib/i18n";

type Props = { patientId: string; synthetic: boolean; disabled: boolean; onText: (text: string) => void; onError: (message: string) => void };

/** Records the visit with the microphone and returns a real AI transcript. Audio is never stored. */
export function VisitRecorder({ patientId, synthetic, disabled, onText, onError }: Props) {
  const { tr } = useT();
  const [state, setState] = useState<"idle" | "recording" | "transcribing">("idle");
  const [seconds, setSeconds] = useState(0);
  const { t, lang } = useT(); const [spoken, setSpoken] = useState<Lang>(lang);
  useEffect(() => setSpoken(lang), [lang]);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  useEffect(() => () => { recorder.current?.stream.getTracks().forEach((t) => t.stop()); }, []);
  useEffect(() => {
    if (state !== "recording") return;
    const id = window.setInterval(() => setSeconds((s) => { if (s >= 600) { recorder.current?.stop(); } return s + 1; }), 1000);
    return () => window.clearInterval(id);
  }, [state]);

  const start = async () => {
    if (!synthetic) { onError("Confirm the visit is synthetic test data before recording."); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { onError("This browser cannot record audio. Type the statements instead."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = rec.mimeType || "audio/webm";
        const blob = new Blob(chunks.current, { type });
        if (!blob.size) { setState("idle"); onError("Nothing was recorded."); return; }
        setState("transcribing");
        const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
        const form = new FormData();
        form.set("patientId", patientId); form.set("syntheticOnly", "true"); form.set("language", spoken); form.set("file", new File([blob], `visit.${ext}`, { type }));
        try { const result = await transcribeVisitAudio(patientId, form); onText(result.text); }
        catch (e) { onError(e instanceof Error ? e.message : tr("Transcription failed. Please type the statements.")); }
        finally { setState("idle"); }
      };
      recorder.current = rec; setSeconds(0); rec.start(1000); setState("recording");
    } catch { onError("Microphone access was blocked. Allow the microphone in your browser settings, or type the statements."); }
  };

  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const select = <label className="flex items-center gap-2 text-xs text-muted-foreground">{t("rec.language")}<select value={spoken} disabled={state !== "idle"} onChange={(e) => setSpoken(e.target.value as Lang)} className="h-9 rounded-md border border-input bg-card px-2 text-sm text-foreground">{LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></label>;
  const button = state === "recording" ? <Button type="button" variant="destructive" onClick={() => recorder.current?.stop()}><Square />{t("rec.stop")} · {time}</Button>
    : state === "transcribing" ? <Button type="button" variant="outline" disabled><Loader2 className="animate-spin" />{t("rec.transcribing")}</Button>
    : <Button type="button" variant="outline" disabled={disabled || !synthetic} onClick={start}><Mic />{t("rec.record")}</Button>;
  return <div className="flex flex-wrap items-center gap-2">{button}{select}</div>;
}
