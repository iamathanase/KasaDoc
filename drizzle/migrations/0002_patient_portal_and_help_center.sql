ALTER TABLE public.patients ADD COLUMN portal_access boolean NOT NULL DEFAULT false;
CREATE INDEX patients_portal_email_idx ON public.patients (lower(email)) WHERE portal_access;
CREATE POLICY "Patients read own portal record" ON public.patients FOR SELECT TO authenticated
 USING (portal_access AND email <> '' AND lower(email) = lower(coalesce((select auth.jwt()->>'email'), '')) AND (select auth.jwt()->>'aal') = 'aal2');
CREATE POLICY "Patients read own portal visits" ON public.visits FOR SELECT TO authenticated
 USING ((select auth.jwt()->>'aal') = 'aal2' AND patient_id IN (SELECT p.id FROM public.patients p WHERE p.portal_access AND p.email <> '' AND lower(p.email) = lower(coalesce((select auth.jwt()->>'email'), ''))));
CREATE TABLE public.support_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 category text NOT NULL CHECK (category IN ('records','access','billing','technical','other')),
 subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 160),
 message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 4000),
 status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.support_requests TO authenticated;
GRANT ALL ON public.support_requests TO service_role;
ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own requests" ON public.support_requests FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Create own requests" ON public.support_requests FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id AND status = 'open');
CREATE INDEX support_requests_user_idx ON public.support_requests (user_id, created_at DESC);