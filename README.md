# KasaDoc

Offline-first, AI-assisted clinical consultation workspace and private EHR pilot built with **Next.js (App Router)**, **React**, **Tailwind CSS v4**, and **Supabase**.

## Features

- **Offline-first Consultation Demo (`/`)**: Simulated ambient Twi / English / French consultation workspace with live transcript, interactive SOAP editor, medication allergy & drug-interaction safety engine, weight-based dosing, orders, audit log, and hold-to-sign workflow persisted to `localStorage`.
- **Clinician Accounts & Private Patient Records (`/auth`, `/account`, `/patients`)**: Supabase Auth (email/password + Google OAuth) and Row-Level Security (RLS) backed patient directory, daily clinic queue, structured SOAP notes, safe prescribing formulary, HL7 FHIR R4 export, and synthetic-pilot AI drafting/transcription via OpenAI.
- **Patient Portal (`/portal`)**: Read-only patient visit history protected by email + password + TOTP 6-digit authenticator verification (`aal2`), plus an offline demo preview.
- **Help Center (`/help`)**: Multilingual FAQs, authenticated support request tracking, WhatsApp assistant demo, and SMS code demo.
- **Multilingual UI**: English (`en`), Twi (`tw`), and French (`fr`) switcher across screens.

## Folder Structure

```
src/
├── app/                   # Next.js App Router pages, layouts, and API route handlers
│   ├── (authenticated)/   # Auth-protected clinician routes (/account, /patients)
│   └── api/               # REST API route handlers (auth-checked via Supabase Bearer JWT)
├── components/
│   ├── auth/              # Authentication forms
│   ├── consultation/      # Offline-first ambient consultation demo UI
│   ├── help/              # Help center demo panels
│   ├── layout/            # Shared navigation & brand logo
│   ├── patients/          # Private patient workspace, queue, prescribing, recorder
│   ├── portal/            # Patient portal UI
│   ├── providers/         # React Query, Auth session, and i18n providers
│   └── ui/                # Reusable shadcn/ui primitives
├── hooks/                 # Custom React hooks
├── lib/
│   ├── ai/                # Server-side OpenAI integration (SOAP drafting & transcription)
│   ├── api/               # Client API fetchers & TanStack Query options
│   ├── clinical/          # Clinical Zod schemas, conflict engine, formulary, FHIR export
│   ├── consultation/      # Offline demo dataset & reducer store
│   ├── i18n/              # Multilingual dictionaries & Twi/French phrase maps
│   └── supabase/          # Browser, server admin, and JWT auth helpers
└── test/                  # Vitest unit tests
```

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables in `.env` (see `.env.example` for Supabase and `OPENAI_API_KEY`).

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
