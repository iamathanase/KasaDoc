import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/providers/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "KasaDoc",
    template: "%s",
  },
  description: "Online, AI-assisted EHR with live clinical intelligence, drug safety checks, and multilingual notes.",
  openGraph: {
    title: "KasaDoc",
    description: "Online, AI-assisted EHR with live clinical intelligence, drug safety checks, and multilingual notes.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
