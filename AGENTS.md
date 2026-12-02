## KasaDoc Architecture Rules
- Clinical demo data and local baseline drafts live in `src/lib/consultation/data.ts`, paired with live internet clinical APIs (`src/lib/clinical/public-apis.ts`, `src/lib/clinical/disease-intel.ts`); why: KasaDoc operates as a connected cloud-and-API workspace while keeping local draft state resilient across page reloads.
- Consult state lives in a reducer (`src/lib/consultation/store.tsx`) persisted to `localStorage`; why: browser draft resilience complements Supabase-backed clinician accounts.
- Medication safety goes through `checkConflicts` in `src/lib/clinical/conflicts.ts`, enforced in both the UI and the reducer; why: a blocked drug must never be selectable by any path.
- Keep AI controls in a viewport-constrained draggable dock (`src/components/consultation/FloatingDock.tsx`), defaulting to bottom center, and use shared `Button` touch sizes; why: phone-style controls stay reachable after dragging or viewport changes.
- Use sheet dialogs for the queue on phones and decision support below wide desktop sizes; why: keep the consultation readable without competing narrow columns.
- Switch between transcript and note below a workspace container width of 680px, keeping both mounted; why: readable narrow views without losing editing state or source references.
- Keep real account/profile routes separate from the public clinical demo; why: account creation does not make simulated visits suitable for real patient data.
- Read and save profiles through authenticated API route handlers (`/api/profile`) and owner-only database policies; why: private account details must not be publicly accessible.
- Maintain one root auth subscriber (`src/components/providers/AppProviders.tsx`) and clear query caches before sign-out; why: consistent session controls without stale private profile data.
- Keep private patients and immutable reviewed visits under authenticated routes (`src/app/(authenticated)/`) with owner-scoped API routes and composite patient/clinician foreign keys; why: history cannot cross clinician or patient boundaries.
- Persist private clinical records only in Supabase, never in browser storage; why: shared devices must not retain medical records after sign-out.
- Rebuild AI context from the current patient's latest bounded visits and disclose the count; why: durable history is separate from model context and cannot imply unlimited recall.
- Gate real AI drafting to explicitly confirmed synthetic pilot data until clinical privacy approvals; why: live inference must not silently send unapproved health information to providers.
- Require saved patient transfer permission on the server before exporting history; why: a disabled browser control is not sufficient authorization.
- Patient portal reads go through RLS policies requiring a confirmed matching email, clinician-enabled `portal_access`, and an `aal2` (TOTP) session, re-checked in `/api/portal/records`; why: patients must pass the 6-digit step and never see other records.
- Hospital interoperability uses consent-gated HL7 FHIR R4 bundles built in `src/lib/clinical/schemas.ts`; why: a standard format any hospital system can import without per-vendor code.
- Visit audio is recorded in the browser and sent once to `/api/patients/[patientId]/transcribe`, never stored, behind the synthetic-data gate; why: audio is the most sensitive form of health data.
- UI text goes through `useT()` dictionaries in `src/lib/i18n/index.tsx` (`en`, `tw`, `fr`; English fallback), language choice kept in `localStorage`; why: one place to add languages without touching clinical data storage.
- Real-patient prescribing uses the fixed formulary in `src/lib/clinical/formulary.ts` via `prescriptionConflict`, re-checked in `POST /api/patients/[patientId]/visits`; why: blocked drugs must be impossible on every path, not just hidden in the UI.
- Main navigation is the labelled `AppBottomNav` (`src/components/layout/AppBottomNav.tsx`) with profile and log out; the AI dock default sits above it via CSS; why: clear phone-style controls at the bottom.
- Demo records are fictional, tagged `"(demo)"` in `src/lib/clinical/demo-seed.ts` and loaded per clinician only by an explicit "Load demo patients" action (`POST /api/patients/seed`, idempotent); why: populated demos without mixing silent fake data into real accounts.
- Screen text uses `tr("English")` from `useT()` with English-keyed Twi/French maps in `src/lib/i18n/phrases/*.phrases.ts`; why: translate any screen without inventing keys, falling back to English.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
