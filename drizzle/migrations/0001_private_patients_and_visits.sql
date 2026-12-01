CREATE TABLE public.patients (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 clinician_id uuid NOT NULL,
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
 email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 254),
 transfer_consent boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (id, clinician_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.patients TO authenticated;
GRANT ALL ON public.patients TO service_role;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own patients" ON public.patients FOR SELECT TO authenticated USING ((select auth.uid()) = clinician_id);
CREATE POLICY "Create own patients" ON public.patients FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = clinician_id);
CREATE POLICY "Update own patients" ON public.patients FOR UPDATE TO authenticated USING ((select auth.uid()) = clinician_id) WITH CHECK ((select auth.uid()) = clinician_id);
CREATE POLICY "Delete own patients" ON public.patients FOR DELETE TO authenticated USING ((select auth.uid()) = clinician_id);
CREATE INDEX patients_clinician_idx ON public.patients(clinician_id, created_at DESC);
CREATE TABLE public.visits (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 patient_id uuid NOT NULL,
 clinician_id uuid NOT NULL,
 statements text NOT NULL CHECK (char_length(statements) BETWEEN 1 AND 20000),
 note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 30000),
 ai_assisted boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (patient_id, clinician_id) REFERENCES public.patients(id, clinician_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT ON public.visits TO authenticated;
GRANT ALL ON public.visits TO service_role;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own visits" ON public.visits FOR SELECT TO authenticated USING ((select auth.uid()) = clinician_id);
CREATE POLICY "Create own visits" ON public.visits FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = clinician_id AND EXISTS (SELECT 1 FROM public.patients p WHERE p.id = patient_id AND p.clinician_id = (select auth.uid())));
CREATE INDEX visits_patient_idx ON public.visits(patient_id, clinician_id, created_at DESC);
CREATE INDEX visits_clinician_idx ON public.visits(clinician_id);