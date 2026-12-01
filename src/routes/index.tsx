import { createFileRoute } from "@tanstack/react-router";
import { KasaApp } from "@/components/kasadoc/KasaApp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "KasaDoc — Ambient clinical notes, offline-first" },
      { name: "description", content: "Offline-first EHR with ambient Twi, English and French note-taking, safety checks and clinician sign-off." },
      { property: "og:title", content: "KasaDoc — Ambient clinical notes, offline-first" },
      { property: "og:description", content: "Offline-first EHR with ambient Twi, English and French note-taking, safety checks and clinician sign-off." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: KasaApp,
});
