import type { Metadata } from "next";
import { KasaApp } from "@/components/consultation/KasaApp";

export const metadata: Metadata = {
  title: "KasaDoc — Ambient clinical notes, offline-first",
  description:
    "Offline-first EHR with ambient Twi, English and French note-taking, safety checks and clinician sign-off.",
  openGraph: {
    title: "KasaDoc — Ambient clinical notes, offline-first",
    description:
      "Offline-first EHR with ambient Twi, English and French note-taking, safety checks and clinician sign-off.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function HomePage() {
  return <KasaApp />;
}
