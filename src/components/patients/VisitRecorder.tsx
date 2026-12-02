"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { transcribeVisitAudio } from "@/lib/api/clinical";
import { formatDialogueTurns, type DialogueSpeaker } from "@/lib/clinical/dialogue";
import { LANGUAGES, useT, type Lang } from "@/lib/i18n";

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const SPEECH_LANG: Record<Lang, string> = {
  en: "en-GH",
  fr: "fr-FR",
  tw: "ak-GH",
};

type Props = {
  patientId: string;
  synthetic: boolean;
  disabled: boolean;
  onText: (text: string) => void;
  onError: (message: string) => void;
};

/** Records the visit with the microphone and returns a real AI transcript, with browser Web Speech fallback. Audio is never stored. */
export function VisitRecorder({ patientId, synthetic, disabled, onText, onError }: Props) {
  const { t, tr, lang } = useT();
  const [state, setState] = useState<"idle" | "recording" | "transcribing">("idle");
  const [seconds, setSeconds] = useState(0);
  const [spoken, setSpoken] = useState<Lang>(lang);
  const [speakerHint, setSpeakerHint] = useState<"auto" | DialogueSpeaker>("auto");
  const [livePreview, setLivePreview] = useState("");
  const [fallbackNotice, setFallbackNotice] = useState("");
  useEffect(() => setSpoken(lang), [lang]);

  const recorder = useRef<MediaRecorder | null>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const chunks = useRef<Blob[]>([]);
  const speechFinal = useRef("");
  const speechLatest = useRef("");
  const speechOnlyMode = useRef(false);
  const stoppingRef = useRef(false);

  const stopSpeechRecognition = () => {
    stoppingRef.current = true;
    try {
      recognition.current?.stop();
    } catch {
      /* Ignore already-stopped recognition instance. */
    }
    recognition.current = null;
  };

  useEffect(
    () => () => {
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
      stopSpeechRecognition();
    },
    [],
  );

  const stopRecordingRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (state !== "recording") return;
    const id = window.setInterval(
      () =>
        setSeconds((s) => {
          if (s >= 600) {
            stopRecordingRef.current();
          }
          return s + 1;
        }),
      1000,
    );
    return () => window.clearInterval(id);
  }, [state]);

  const startBrowserSpeech = (targetLang: Lang) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return false;

    speechFinal.current = "";
    speechLatest.current = "";
    stoppingRef.current = false;

    const createAndStart = (locale: string, allowLocaleFallback: boolean) => {
      const rec = new Ctor();
      rec.lang = locale;
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event) => {
        let finalAdd = "";
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const item = event.results[i];
          if (!item) continue;
          const text = item[0]?.transcript ?? "";
          if (!text) continue;
          if (item.isFinal) {
            finalAdd += `${text} `;
          } else {
            interim += text;
          }
        }
        if (finalAdd) {
          speechFinal.current = `${speechFinal.current} ${finalAdd}`.trim();
        }
        const combined = `${speechFinal.current} ${interim}`.trim();
        speechLatest.current = combined;
        setLivePreview(combined);
      };
      rec.onerror = (event) => {
        if (event.error === "language-not-supported" && allowLocaleFallback) {
          try {
            rec.stop();
          } catch {
            /* Ignore stop failure on retry. */
          }
          createAndStart("en-US", false);
        }
      };
      rec.onend = () => {
        if (!stoppingRef.current && speechOnlyMode.current) {
          try {
            rec.start();
          } catch {
            /* Recognition ended naturally. */
          }
        }
      };
      recognition.current = rec;
      rec.start();
    };

    try {
      createAndStart(SPEECH_LANG[targetLang], true);
      return true;
    } catch {
      recognition.current = null;
      return false;
    }
  };

  const deliverBrowserSpeech = async (rawSpeech: string) => {
    let finalText = rawSpeech.trim();
    if (!finalText) return;
    if (spoken !== "en") {
      try {
        const res = await fetch("/api/clinical-intel/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: finalText.slice(0, 2000), from: spoken, to: "en" }),
        });
        if (res.ok) {
          const json = (await res.json()) as { translatedText?: string };
          if (json.translatedText?.trim()) {
            finalText = json.translatedText.trim();
          }
        }
      } catch {
        /* Keep captured text if offline translation fails */
      }
    }
    const targetSpeaker: DialogueSpeaker =
      speakerHint === "clinician" ? "clinician" : "patient";
    const formatted = formatDialogueTurns([{ speaker: targetSpeaker, text: finalText }]);
    setFallbackNotice(tr("Transcribed via browser speech fallback."));
    onText(formatted || finalText);
  };

  const stopRecording = () => {
    stopSpeechRecognition();
    if (speechOnlyMode.current) {
      speechOnlyMode.current = false;
      const text = (speechFinal.current || speechLatest.current).trim();
      setLivePreview("");
      setState("idle");
      if (!text) {
        onError(tr("Nothing was recorded."));
        return;
      }
      void deliverBrowserSpeech(text);
      return;
    }
    recorder.current?.stop();
  };

  useEffect(() => {
    stopRecordingRef.current = stopRecording;
  });

  const start = async () => {
    setFallbackNotice("");
    setLivePreview("");
    if (!synthetic) {
      onError("Confirm the visit is synthetic test data before recording.");
      return;
    }

    const canRecordAudio =
      Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";
    const speechAvailable = Boolean(getSpeechRecognitionCtor());

    if (!canRecordAudio && !speechAvailable) {
      onError("This browser cannot record audio. Type the statements instead.");
      return;
    }

    if (!canRecordAudio && speechAvailable) {
      speechOnlyMode.current = true;
      if (startBrowserSpeech(spoken)) {
        setSeconds(0);
        setState("recording");
        return;
      }
      speechOnlyMode.current = false;
      onError("This browser cannot record audio. Type the statements instead.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm", "audio/mp4", "audio/ogg"].find((m) =>
        MediaRecorder.isTypeSupported(m),
      );
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      speechOnlyMode.current = false;
      startBrowserSpeech(spoken);

      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data);
      };
      rec.onstop = async () => {
        stopSpeechRecognition();
        stream.getTracks().forEach((track) => track.stop());
        const capturedSpeech = (speechFinal.current || speechLatest.current).trim();
        setLivePreview("");

        const type = rec.mimeType || "audio/webm";
        const blob = new Blob(chunks.current, { type });
        if (!blob.size) {
          if (capturedSpeech) {
            await deliverBrowserSpeech(capturedSpeech);
          } else {
            onError(tr("Nothing was recorded."));
          }
          setState("idle");
          return;
        }

        setState("transcribing");
        const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
        const form = new FormData();
        form.set("patientId", patientId);
        form.set("syntheticOnly", "true");
        form.set("language", spoken);
        form.set("speakerHint", speakerHint);
        form.set("file", new File([blob], `visit.${ext}`, { type }));

        try {
          const result = await transcribeVisitAudio(patientId, form);
          onText(result.text);
        } catch (e) {
          if (capturedSpeech) {
            await deliverBrowserSpeech(capturedSpeech);
          } else {
            onError(
              e instanceof Error
                ? e.message
                : tr("Transcription failed. Please type the statements."),
            );
          }
        } finally {
          setState("idle");
        }
      };

      recorder.current = rec;
      setSeconds(0);
      rec.start(1000);
      setState("recording");
    } catch {
      stopSpeechRecognition();
      onError(
        "Microphone access was blocked. Allow the microphone in your browser settings, or type the statements.",
      );
    }
  };

  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const speakerSelect = (
    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {tr("Speaker")}
      <select
        value={speakerHint}
        disabled={state !== "idle"}
        onChange={(e) => setSpeakerHint(e.target.value as "auto" | DialogueSpeaker)}
        className="h-9 rounded-md border border-input bg-card px-2 text-sm text-foreground"
      >
        <option value="auto">{tr("Auto (AI detects)")}</option>
        <option value="clinician">{tr("Doctor / Nurse")}</option>
        <option value="patient">{tr("Patient")}</option>
      </select>
    </label>
  );
  const select = (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      {t("rec.language")}
      <select
        value={spoken}
        disabled={state !== "idle"}
        onChange={(e) => setSpoken(e.target.value as Lang)}
        className="h-9 rounded-md border border-input bg-card px-2 text-sm text-foreground"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
  const button =
    state === "recording" ? (
      <Button type="button" variant="destructive" onClick={stopRecording}>
        <Square />
        {t("rec.stop")} · {time}
      </Button>
    ) : state === "transcribing" ? (
      <Button type="button" variant="outline" disabled>
        <Loader2 className="animate-spin" />
        {t("rec.transcribing")}
      </Button>
    ) : (
      <Button type="button" variant="outline" disabled={disabled || !synthetic} onClick={start}>
        <Mic />
        {t("rec.record")}
      </Button>
    );

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {button}
        {select}
        {speakerSelect}
      </div>
      {state === "recording" && livePreview && (
        <p className="rounded-md bg-secondary/70 px-2.5 py-1.5 text-xs text-foreground">
          <span className="font-medium text-muted-foreground">{tr("Live dictation…")} </span>
          {livePreview}
        </p>
      )}
      {fallbackNotice && state === "idle" && (
        <p className="text-xs text-muted-foreground">{fallbackNotice}</p>
      )}
      <p className="text-[11px] text-muted-foreground">
        {tr("Speak Twi, French, or English — AI automatically writes clear English for the doctor.")}
      </p>
    </div>
  );
}
