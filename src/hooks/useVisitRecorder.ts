"use client";

import { useEffect, useRef, useState } from "react";
import { transcribeVisitAudio } from "@/lib/api/clinical";
import { formatDialogueTurns, type DialogueSpeaker } from "@/lib/clinical/dialogue";
import { useT, type Lang } from "@/lib/i18n";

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

interface UseVisitRecorderOptions {
  patientId: string;
  onText: (text: string) => void;
  onError: (message: string) => void;
}

/** Manages microphone audio recording, Web Speech live dictation fallback, and English diarization. */
export function useVisitRecorder({ patientId, onText, onError }: UseVisitRecorderOptions) {
  const { tr, lang } = useT();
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
  const stopRef = useRef<() => void>(() => {});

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

  useEffect(() => {
    if (state !== "recording") return;
    const id = window.setInterval(() => {
      setSeconds((s) => {
        if (s >= 600) stopRef.current();
        return s + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [state]);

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
        /* Keep captured text if offline translation fails. */
      }
    }
    const targetSpeaker: DialogueSpeaker =
      speakerHint === "clinician" ? "clinician" : "patient";
    const formatted = formatDialogueTurns([{ speaker: targetSpeaker, text: finalText }]);
    setFallbackNotice(tr("Transcribed via browser speech fallback."));
    onText(formatted || finalText);
  };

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
          if (item.isFinal) finalAdd += `${text} `;
          else interim += text;
        }
        if (finalAdd) speechFinal.current = `${speechFinal.current} ${finalAdd}`.trim();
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
    stopRef.current = stopRecording;
  });

  const startRecording = async () => {
    setFallbackNotice("");
    setLivePreview("");

    const canRecordAudio =
      Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";
    const speechAvailable = Boolean(getSpeechRecognitionCtor());

    if (!canRecordAudio && !speechAvailable) {
      onError(tr("This browser cannot record audio. Add conversation turns manually instead."));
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
      onError(tr("This browser cannot record audio. Add conversation turns manually instead."));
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
                : tr("Transcription failed. Please add conversation turns manually."),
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
        tr("Microphone access was blocked. Allow the microphone in your browser settings."),
      );
    }
  };

  return {
    state,
    seconds,
    spoken,
    setSpoken,
    speakerHint,
    setSpeakerHint,
    livePreview,
    fallbackNotice,
    startRecording,
    stopRecording,
  };
}
