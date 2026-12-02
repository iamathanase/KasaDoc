import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KasaAiVisitDock } from "@/components/patients/KasaAiVisitDock";
import { useVisitRecorder } from "@/hooks/useVisitRecorder";
import { LanguageProvider } from "@/lib/i18n";

vi.mock("@/lib/api/clinical", () => ({
  transcribeVisitAudio: vi.fn(),
}));

import { transcribeVisitAudio } from "@/lib/api/clinical";

type SpeechEvent = {
  resultIndex: number;
  results: Array<{ isFinal: boolean; 0: { transcript: string } }>;
};

function Harness({
  onText,
  onError,
  consented,
  onConsent,
}: {
  onText: (t: string) => void;
  onError: (m: string) => void;
  consented: boolean;
  onConsent: () => void;
}) {
  const rec = useVisitRecorder({
    patientId: "11111111-1111-1111-1111-111111111111",
    onText,
    onError,
  });

  return (
    <KasaAiVisitDock
      patientFirstName="Ama"
      consented={consented}
      onConsent={onConsent}
      recorderState={rec.state}
      seconds={rec.seconds}
      hasStatements={false}
      drafting={false}
      disabled={false}
      onStartRecording={() => void rec.startRecording()}
      onStopRecording={rec.stopRecording}
      onDraft={vi.fn()}
    />
  );
}

describe("Unified Kasa AI Hold-to-Agree recording flow", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, "SpeechRecognition");
    Reflect.deleteProperty(window, "webkitSpeechRecognition");
  });

  it("opens consent from Kasa AI, starts recording after hold, and uses Web Speech fallback if server fails", async () => {
    vi.mocked(transcribeVisitAudio).mockRejectedValueOnce(new Error("AI unavailable"));

    const capturedHandlers: Array<(event: SpeechEvent) => void> = [];
    class MockSpeechRecognition {
      lang = "en-GH";
      continuous = true;
      interimResults = true;
      onresult: ((event: SpeechEvent) => void) | null = null;
      onerror = null;
      onend = null;
      start() {
        if (this.onresult) capturedHandlers.push(this.onresult);
      }
      stop() {}
    }
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = MockSpeechRecognition;

    const fakeTrack = { stop: vi.fn() };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn(async () => ({ getTracks: () => [fakeTrack] })),
      },
    });

    class MockMediaRecorder {
      static isTypeSupported = () => true;
      mimeType = "audio/webm";
      stream = { getTracks: () => [fakeTrack] };
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => Promise<void> | void) | null = null;
      start() {
        this.ondataavailable?.({ data: new Blob(["bytes"], { type: "audio/webm" }) });
      }
      stop() {
        void this.onstop?.();
      }
    }
    (globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = MockMediaRecorder;

    let time = 0;
    vi.spyOn(performance, "now").mockImplementation(() => time);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      time += 600;
      cb(time);
      return 1;
    });

    const onText = vi.fn();
    const onError = vi.fn();
    let consented = false;
    const { rerender } = render(
      <LanguageProvider>
        <Harness
          onText={onText}
          onError={onError}
          consented={consented}
          onConsent={() => {
            consented = true;
            rerender(
              <LanguageProvider>
                <Harness
                  onText={onText}
                  onError={onError}
                  consented
                  onConsent={vi.fn()}
                />
              </LanguageProvider>,
            );
          }}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /start kasa ai recording/i }));
    const holdBtn = screen.getByRole("button", { name: /hold to agree/i });
    fireEvent.pointerDown(holdBtn);

    await waitFor(() => expect(capturedHandlers.length).toBeGreaterThan(0));

    act(() => {
      capturedHandlers[0]?.({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: "Fever and body aches since yesterday." } }],
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /stop & draft/i }));

    await waitFor(() => {
      expect(onText).toHaveBeenCalledWith("Patient: Fever and body aches since yesterday.");
    });
    expect(onError).not.toHaveBeenCalled();
  });
});
