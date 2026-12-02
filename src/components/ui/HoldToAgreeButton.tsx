"use client";

import { useEffect, useRef, useState } from "react";
import { Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HoldToAgreeButtonProps {
  label: string;
  onComplete: () => void;
  holdMs?: number;
  disabled?: boolean;
  className?: string;
}

/** Press-and-hold confirmation button used for patient recording consent agreements. */
export function HoldToAgreeButton({
  label,
  onComplete,
  holdMs = 1100,
  disabled = false,
  className,
}: HoldToAgreeButtonProps) {
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef(0);
  const completedRef = useRef(false);

  const stopHold = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setProgress(0);
  };

  useEffect(() => () => stopHold(), []);

  const beginHold = () => {
    if (disabled || rafRef.current !== null) return;
    completedRef.current = false;
    startRef.current = performance.now();

    const step = (now: number) => {
      const ratio = Math.min((now - startRef.current) / holdMs, 1);
      setProgress(ratio);
      if (ratio >= 1) {
        rafRef.current = null;
        setProgress(0);
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={disabled}
      onPointerDown={beginHold}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          beginHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          stopHold();
        }
      }}
      aria-label={label}
      className={cn(
        "relative h-8 select-none overflow-hidden rounded-full bg-success px-3 text-xs font-semibold text-dock hover:bg-success/90",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 bg-white/30 transition-none"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
      <Fingerprint className="relative size-3.5" />
      <span className="relative">{label}</span>
    </Button>
  );
}
