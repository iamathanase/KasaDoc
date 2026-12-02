"use client";

import { useState } from "react";
import { Loader2, Mic, ShieldCheck, Sparkles, Square, X } from "lucide-react";
import { FloatingDock } from "@/components/consultation/FloatingDock";
import { Button } from "@/components/ui/button";
import { HoldToAgreeButton } from "@/components/ui/HoldToAgreeButton";
import { useT } from "@/lib/i18n";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

interface KasaAiVisitDockProps {
  patientFirstName: string;
  consented: boolean;
  onConsent: () => void;
  recorderState: "idle" | "recording" | "transcribing";
  seconds: number;
  hasStatements: boolean;
  drafting: boolean;
  disabled: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onDraft: () => void;
}

/** Single unified Kasa AI floating dock: hold-to-agree consent → record → English chat → auto-draft. */
export function KasaAiVisitDock({
  patientFirstName,
  consented,
  onConsent,
  recorderState,
  seconds,
  hasStatements,
  drafting,
  disabled,
  onStartRecording,
  onStopRecording,
  onDraft,
}: KasaAiVisitDockProps) {
  const { tr } = useT();
  const [askingConsent, setAskingConsent] = useState(false);

  const handlePrimaryClick = () => {
    if (!consented) {
      setAskingConsent(true);
      return;
    }
    onStartRecording();
  };

  return (
    <FloatingDock>
      {recorderState === "transcribing" || drafting ? (
        <div className="flex items-center gap-2 px-3 py-1.5" role="status">
          <Sparkles className="size-4 animate-pulse text-warning" />
          <span className="text-xs font-medium">
            {recorderState === "transcribing"
              ? tr("Translating speech to English…")
              : tr("Kasa AI is drafting the note…")}
          </span>
        </div>
      ) : recorderState === "recording" ? (
        <div className="flex items-center gap-2.5 pl-1.5 pr-1">
          <span className="size-2.5 animate-pulse rounded-full bg-destructive" aria-hidden />
          <div className="min-w-16 leading-tight">
            <div className="text-xs font-semibold tabular-nums">
              {fmt(seconds)}{" "}
              <span className="text-[10px] font-normal text-dock-foreground/65">{tr("LIVE")}</span>
            </div>
            <div className="text-[10px] text-dock-foreground/65">{tr("Listening…")}</div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={onStopRecording}
            aria-label={tr("Stop & draft")}
            className="h-8 rounded-full bg-dock-foreground px-3 text-xs font-semibold text-dock hover:bg-dock-foreground/90"
          >
            <Square className="size-3 fill-current" />
            {tr("Stop & Draft")}
          </Button>
        </div>
      ) : askingConsent && !consented ? (
        <div className="flex max-w-md flex-wrap items-center gap-2 px-1.5 py-0.5 sm:flex-nowrap">
          <ShieldCheck className="size-4 shrink-0 text-success" />
          <div className="min-w-0 flex-1 text-xs leading-snug">
            <span className="font-semibold">{tr("Patient consent")}: </span>
            <span className="text-dock-foreground/80">
              {tr("Hold for {name} to agree & start", { name: patientFirstName || tr("patient") })}
            </span>
          </div>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="dock-action size-8 rounded-full"
            title={tr("Cancel")}
            aria-label={tr("Cancel")}
            onClick={() => setAskingConsent(false)}
          >
            <X className="size-3.5" />
          </Button>
          <HoldToAgreeButton
            label={tr("Hold to agree")}
            onComplete={() => {
              onConsent();
              setAskingConsent(false);
              onStartRecording();
            }}
          />
        </div>
      ) : (
        <div className="flex items-center gap-2 pr-2">
          <Button
            type="button"
            size="touch"
            disabled={disabled}
            aria-label={tr("Start Kasa AI recording")}
            title={tr("Click to get consent and record")}
            onClick={handlePrimaryClick}
            className="size-10 rounded-full bg-accent text-accent-foreground hover:bg-accent/90 [&_svg]:size-4"
          >
            <Mic />
          </Button>
          <button
            type="button"
            disabled={disabled}
            onClick={handlePrimaryClick}
            className="min-w-0 text-left leading-tight"
          >
            <p className="text-xs font-semibold">Kasa AI</p>
            <p className="text-[11px] text-dock-foreground/70">
              {consented ? tr("Tap to record") : tr("Consent & record")}
            </p>
          </button>
          {hasStatements && consented && (
            <Button
              type="button"
              size="sm"
              disabled={disabled}
              onClick={onDraft}
              title={tr("Draft SOAP note with Kasa AI")}
              className="ml-1 h-8 rounded-full bg-primary px-2.5 text-xs text-primary-foreground hover:bg-primary/90"
            >
              {drafting ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
              {tr("Draft")}
            </Button>
          )}
        </div>
      )}
    </FloatingDock>
  );
}
