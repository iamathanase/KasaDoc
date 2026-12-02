# KasaDoc

AI-assisted clinical consultation workspace and hospital queue/EHR platform built with **Next.js (App Router)**, **React**, **Tailwind CSS v4**, and **Supabase**.

## Features

- **Consultation Workspace (`/`)**: Interactive Twi / English / French consultation workspace with live speaker-separated conversation view, SOAP editor, medication allergy & drug-interaction safety engine, weight-based dosing, orders, audit log, and hold-to-sign workflow.
- **Hospital Queue, Admissions & AI Patient Charts (`/auth`, `/account`, `/patients`)**: Staff/doctor accounts, daily patient queue & admission controls, one-tap `Kasa AI` hold-to-agree voice recording, automatic Twi/French/English → written English two-person chat diarization, SOAP/vitals/ICD-10 drafting, safe prescribing formulary, and HL7 FHIR R4 hospital transfer export.
- **Clinical Reference Hub (`/reference`)**: Disease & condition lookup, ICD-10-CM code finder, medication monographs, medical literature search, and care instruction translation.
- **Help Center (`/help`)**: Multilingual FAQs, support ticket tracking, and AI support chat.
- **Multilingual UI**: English (`en`), Twi (`tw`), and French (`fr`) switcher across screens.

## Folder Structure

```
src/
├── app/                   # Next.js App Router pages, layouts, icons, and API route handlers
│   ├── (authenticated)/   # Auth-protected clinician & staff routes (/account, /patients)
│   └── api/               # REST API route handlers
├── components/
│   ├── auth/              # Hospital staff authentication forms
│   ├── clinical/          # Clinical reference & medication guidance dialogs
│   ├── consultation/      # Consultation workspace UI
│   ├── help/              # Help center & clinical support chat
│   ├── layout/            # Shared navigation & KasaDoc brand logo
│   ├── patients/          # Hospital queue, admissions, WhatsApp-style chat & Kasa AI dock
│   ├── providers/         # React Query, Auth session, and i18n providers
│   └── ui/                # Reusable shadcn/ui primitives & hold-to-agree button
├── hooks/                 # Custom React hooks (audio recorder & session state)
├── lib/
│   ├── ai/                # OpenAI <-> Gemini clinical drafting, diarization & English translation
│   ├── api/               # Client API fetchers & TanStack Query options
│   ├── clinical/          # Clinical schemas, dialogue parser, conflict engine, formulary, FHIR export
│   ├── consultation/      # Consultation baseline dataset & reducer store
│   ├── help/              # Support classification & ticket validation
│   ├── i18n/              # Multilingual dictionaries & Twi/French phrase maps
│   └── supabase/          # Browser, server admin, and JWT auth helpers
└── test/                  # Vitest unit & component tests
```

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables in `.env.local` (see `.env.example` for Supabase, `OPENAI_API_KEY`, and `GEMINI_API_KEY`).

3. Run the development server:

   ```bash
   npm run dev
   ```

4. Run tests, typecheck, lint, and production build:

   ```bash
   npm test
   npm run typecheck
   npm run lint
   npm run build
   ```
