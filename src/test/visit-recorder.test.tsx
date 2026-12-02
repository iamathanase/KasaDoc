import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VisitRecorder } from "@/components/patients/VisitRecorder";
import { LanguageProvider } from "@/lib/i18n";

vi.mock("@/lib/api/clinical", () => ({
  transcribeVisitAudio: vi.fn(),
}));

import { transcribeVisitAudio } from "@/lib/api/clinical";

type SpeechEvent = {
  resultIndex: number;
  results: Array<{ isFinal: boolean; 0: { transcript: string } }>;
};

describe("VisitRecorder browser speech fallback", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, "SpeechRecognition");
    Reflect.deleteProperty(window, "webkitSpeechRecognition");
  });

  it("falls back to captured Web Speech transcript when server transcription fails", async () => {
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

    const onText = vi.fn();
    const onError = vi.fn();

    render(
      <LanguageProvider>
        <VisitRecorder
          patientId="11111111-1111-1111-1111-111111111111"
          synthetic
          disabled={false}
          onText={onText}
          onError={onError}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /record/i }));
    await waitFor(() => expect(capturedHandlers.length).toBeGreaterThan(0));

    act(() => {
      capturedHandlers[0]?.({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: "Fever and body aches since yesterday." } }],
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /stop/i }));

    await waitFor(() => {
      expect(onText).toHaveBeenCalledWith("Patient: Fever and body aches since yesterday.");
    });
    expect(onError).not.toHaveBeenCalled();
    expect(screen.getByText(/browser speech fallback/i)).toBeInTheDocument();
  });
});
