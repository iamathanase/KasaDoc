# KasaDoc reference study

## Selected reference
Abridge's documented encounter workflow is the closest fit for KasaDoc: queue-linked encounters, consent before capture, separate transcript/note review, and deliberate clinician finalization. This is a workflow reference, not a claim that it is the world's best product.

- [Abridge clinician platform](https://www.abridge.com/platform/clinicians)
- [UCSF workflow guide](https://community-affiliates-internal.ucsf.edu/document/abridge-faqs)

## International comparison
- [Tali, Canada](https://tali.ai/): documentation plus clinical workflow; public materials establish scope but not every encounter-level interaction.
- [Heidi, global](https://www.heidihealth.com/en-ca): structured notes and review; inspected public website, not private app internals.
- [iFlytek, China](https://govt.chinadaily.com.cn/s/201806/28/WS5c6d0d86498e27e338038cee/ai-gives-doctors-a-hand.html): historical speech-enabled documentation evidence, not a current interface audit.
- Nabla was considered but insufficient detailed public encounter UI evidence was verified in this pass.

## Open-source study
[OpenScribe](https://github.com/sammargolis/OpenScribe) is MIT licensed. Inspected its public repository tree and `packages/ui/src/components/recording-view.tsx`: separate pause/resume and stop controls, elapsed time, and accessible names. Its local transcription and separate note-generation stages are useful architectural references, not a production-readiness guarantee. Its documentation warns it is not HIPAA compliant.

No proprietary app code, competitor imagery, logos, or source files were imported. KasaDoc retains original implementation and branding.

## Applied design
- Original teal actions, charcoal audio dock, white clinical surfaces, restrained red/amber safety states.
- Queue-first selection and pinned patient safety context.
- Narrow-workspace transcript/note tabs; split review when sufficient width is available.
- Compact encounter status, quieter vitals, less nested framing.
- Consent, clinician review, and medication blocks remain intact.

## Limits
The clinical workflow still uses simulated patient data and drafts. Real accounts and private profiles are separate. No claim of validated prescribing safety, clinical compliance, actual audio transcription, or external prescription delivery is made.