ALTER TABLE public.patients ADD COLUMN weight_kg numeric(5,1), ADD COLUMN allergy_classes text[] NOT NULL DEFAULT '{}', ADD COLUMN current_med_ids text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.visits ADD COLUMN vitals jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN diagnoses jsonb NOT NULL DEFAULT '[]'::jsonb, ADD COLUMN prescriptions jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE public.queue_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinician_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','in_consult','done')),
  reason text NOT NULL DEFAULT '' CHECK (char_length(reason) <= 200),
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  FOREIGN KEY (patient_id, clinician_id) REFERENCES public.patients(id, clinician_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.queue_entries TO authenticated;
GRANT ALL ON public.queue_entries TO service_role;
ALTER TABLE public.queue_entries ENABLE ROW LEVEL SECURITY;
CREATE INDEX queue_entries_clinician_checked_idx ON public.queue_entries (clinician_id, checked_in_at DESC);
CREATE INDEX queue_entries_patient_idx ON public.queue_entries (patient_id, clinician_id);
CREATE POLICY "Read own queue" ON public.queue_entries FOR SELECT TO authenticated USING ((select auth.uid()) = clinician_id);
CREATE POLICY "Add own queue" ON public.queue_entries FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = clinician_id);
CREATE POLICY "Update own queue" ON public.queue_entries FOR UPDATE TO authenticated USING ((select auth.uid()) = clinician_id) WITH CHECK ((select auth.uid()) = clinician_id);
CREATE POLICY "Remove own queue" ON public.queue_entries FOR DELETE TO authenticated USING ((select auth.uid()) = clinician_id);