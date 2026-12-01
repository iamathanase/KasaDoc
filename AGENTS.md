<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## KasaDoc rules
- Clinical demo data and AI drafts are simulated client-side in src/lib/kasadoc-data.ts; why: the brief asks for an offline-first demo that works with zero internet.
- Consult state lives in a reducer (src/lib/kasadoc-store.tsx) persisted to localStorage; why: the public demo remains offline-capable while Cloud-backed accounts are added separately.
- Medication safety goes through checkConflicts in src/lib/conflicts.ts, enforced in both the UI and the reducer; why: a blocked drug must never be selectable by any path.

- Keep AI controls in a viewport-constrained draggable dock, defaulting to bottom center, and use shared Button touch sizes; why: phone-style controls stay reachable after dragging or viewport changes.
- Use sheet dialogs for the queue on phones and decision support below wide desktop sizes; why: keep the consultation readable without competing narrow columns.

- Switch between transcript and note below a workspace container width of 680px, keeping both mounted; why: readable narrow views without losing editing state or source references.

- Keep real account/profile routes separate from the public clinical demo; why: account creation does not make simulated visits suitable for real patient data.
- Read and save profiles through authenticated server functions and owner-only database policies; why: private account details must not be publicly accessible.
- Maintain one root auth subscriber and clear query caches before sign-out; why: consistent session controls without stale private profile data.
- Keep private patients and immutable reviewed visits under authenticated routes with owner-scoped server functions and composite patient/clinician foreign keys; why: history cannot cross clinician or patient boundaries.
- Persist private clinical records only in Cloud, never in browser storage; why: shared devices must not retain medical records after sign-out.
- Rebuild AI context from the current patient's latest bounded visits and disclose the count; why: durable history is separate from model context and cannot imply unlimited recall.
- Gate real AI drafting to explicitly confirmed synthetic pilot data until clinical privacy approvals; why: live inference must not silently send unapproved health information to providers.
- Require saved patient transfer permission on the server before exporting history; why: a disabled browser control is not sufficient authorization.
- Patient portal reads go through RLS policies requiring a confirmed matching email, clinician-enabled portal_access and an aal2 (TOTP) session, re-checked in the server function; why: patients must pass the 6-digit step and never see other records.
- Hospital interoperability uses consent-gated HL7 FHIR R4 bundles built in src/lib/clinical.ts; why: a standard format any hospital system can import without per-vendor code.
- Visit audio is recorded in the browser and sent once to transcribeVisitAudio (openai/gpt-transcribe), never stored, behind the synthetic-data gate; why: audio is the most sensitive form of health data.
- UI text goes through useT() dictionaries in src/lib/i18n.tsx (en, tw, fr; English fallback), language choice kept in localStorage; why: one place to add languages without touching clinical data storage.
- Real-patient prescribing uses the fixed formulary in src/lib/formulary.ts via prescriptionConflict, re-checked in saveVisit; why: blocked drugs must be impossible on every path, not just hidden in the UI.
- Main navigation is the labelled AppBottomNav (src/components/AppBottomNav.tsx) with profile and log out; the AI dock default sits above it via CSS; why: clear phone-style controls at the bottom.
- Demo records are fictional, tagged "(demo)" in src/lib/demo-seed.ts and loaded per clinician only by an explicit "Load demo patients" action (seedDemoData, idempotent); why: populated demos without mixing silent fake data into real accounts.
- Screen text uses tr("English") from useT() with English-keyed Twi/French maps in src/lib/phrases/*.phrases.ts (auto-merged); why: translate any screen without inventing keys, falling back to English.
