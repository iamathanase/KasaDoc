import type { Metadata } from "next";
import { KasaApp } from "@/components/consultation/KasaApp";

export const metadata: Metadata = {
  title: "KasaDoc — Online AI clinical workspace & live medical intelligence",
  description:
    "Cloud-connected EHR with live clinical APIs, ambient Twi, English and French note-taking, safety checks and clinician sign-off.",
  openGraph: {
    title: "KasaDoc — Online AI clinical workspace & live medical intelligence",
    description:
      "Cloud-connected EHR with live clinical APIs, ambient Twi, English and French note-taking, safety checks and clinician sign-off.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function HomePage() {
  return <KasaApp />;
}
