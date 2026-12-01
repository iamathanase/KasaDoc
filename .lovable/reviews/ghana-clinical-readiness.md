# KasaDoc Ghana clinical readiness

## Verified in this step
- Private patients and visit history are stored in Cloud with clinician-owner access policies. Patient/clinician composite foreign keys prevent mixing records.
- Reviewed visits persist; statements and notes read back after reload. The UI does not store private records in localStorage.
- Actual AI drafting works with synthetic data, including a patient-specific fact from a previous visit. Names, contact fields and IDs are excluded from the structured prompt. Identifiers typed inside free-text statements are not automatically de-identified.
- AI receives the latest 20 saved visits, not unlimited history. The UI reports how many records were used. Older records remain accessible through paginated history.
- Model discovery returned workspace_models: included and zero provider retention for openai/gpt-6-astra on Responses. This is not a substitute for a healthcare data-processing agreement or a compliance certification.
- Patient-authorized plain-text exports preserve all saved statements and notes, up to 500 visits. Larger histories fail explicitly rather than silently truncate.
- Basic security checks found no issues. Deep code analysis has not been performed.
- Thirteen rule/safety tests passed. Two temporary clinicians verified patient history isolation, cross-account record denial, sign-out blocking, downloads, and actual inference. Synthetic verification records were removed afterwards.

## Before real patient use
The Ghana Data Protection Commission’s [official compliance guidance](https://dpc.gov.gh/compliance/) states that controllers must register before processing personal data. It also describes internal policies, privacy notices, consent forms, a data protection supervisor, security safeguards and breach notification procedures. Its guidance calls for a data-protection impact assessment for sensitive-data processing and new AI technology.

The clinic must establish the lawful basis for care records and each disclosure; document retention/deletion and patient-rights procedures; assess hosting location, international transfers and provider/subprocessor contracts; verify clinical qualifications and review responsibilities; and complete a security/clinical risk assessment. These are owner/legal/clinical decisions, not approvals the app can infer.

## Outstanding delivery
- App email has no configured sender domain. No email-send function was added and no records were emailed. A secure patient transfer design should authenticate the patient or use a suitably protected, expiring access flow rather than send health data in plaintext email. Managed app email supports links, not file attachments.
- GitHub sync must be connected or checked by the owner in Project settings → Git. The agent commits code but cannot inspect sync status or run git push.
- The root consultation remains an offline simulated demo; the separate private workspace uses real Cloud persistence and online AI. Live voice recording, real transcription, prescriptions and inter-hospital integrations remain unimplemented.

## Free API research
[public-apis/public-apis](https://github.com/public-apis/public-apis/) is a public catalogue, not one free AI service or a medical data processor. Browsing requires no GitHub sign-in. Catalogue entries have their own keys, costs, limits and contracts; none was granted access to patient information. Supported metered Lovable AI was used instead, with that cost visible before requesting drafts.