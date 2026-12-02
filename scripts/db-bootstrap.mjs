import pg from "pg";

const { Client } = pg;

function sanitizePgUrl(raw) {
  const url = new URL(raw);
  url.searchParams.delete("sslmode");
  url.searchParams.delete("supa");
  return url.toString();
}

function policyBlock(tableName, policyName, createSql) {
  const escapedTable = tableName.replace(/'/g, "''");
  const escapedPolicy = policyName.replace(/'/g, "''");
  return `
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = '${escapedTable}'
      AND policyname = '${escapedPolicy}'
  ) THEN
    ${createSql};
  END IF;
END $$;`;
}

export const KASADOC_SCHEMA_SQL = `
-- 0000_create_private_clinician_profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
${policyBlock(
  "profiles",
  "Read own profile",
  `CREATE POLICY "Read own profile" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) = id)`,
)}
${policyBlock(
  "profiles",
  "Create own profile",
  `CREATE POLICY "Create own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id)`,
)}
${policyBlock(
  "profiles",
  "Edit own profile",
  `CREATE POLICY "Edit own profile" ON public.profiles FOR UPDATE TO authenticated USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id)`,
)}
CREATE OR REPLACE FUNCTION public.create_clinician_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', ''), 120))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.create_clinician_profile() FROM public, anon, authenticated;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'auth' AND c.relname = 'users' AND t.tgname = 'create_clinician_profile'
  ) THEN
    CREATE TRIGGER create_clinician_profile
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.create_clinician_profile();
  END IF;
END $$;
INSERT INTO public.profiles (id, display_name)
SELECT id, left(coalesce(raw_user_meta_data->>'display_name', raw_user_meta_data->>'full_name', ''), 120)
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 0001_private_patients_and_visits
CREATE TABLE IF NOT EXISTS public.patients (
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
${policyBlock(
  "patients",
  "Read own patients",
  `CREATE POLICY "Read own patients" ON public.patients FOR SELECT TO authenticated USING ((select auth.uid()) = clinician_id)`,
)}
${policyBlock(
  "patients",
  "Create own patients",
  `CREATE POLICY "Create own patients" ON public.patients FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = clinician_id)`,
)}
${policyBlock(
  "patients",
  "Update own patients",
  `CREATE POLICY "Update own patients" ON public.patients FOR UPDATE TO authenticated USING ((select auth.uid()) = clinician_id) WITH CHECK ((select auth.uid()) = clinician_id)`,
)}
${policyBlock(
  "patients",
  "Delete own patients",
  `CREATE POLICY "Delete own patients" ON public.patients FOR DELETE TO authenticated USING ((select auth.uid()) = clinician_id)`,
)}
CREATE INDEX IF NOT EXISTS patients_clinician_idx ON public.patients(clinician_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.visits (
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
${policyBlock(
  "visits",
  "Read own visits",
  `CREATE POLICY "Read own visits" ON public.visits FOR SELECT TO authenticated USING ((select auth.uid()) = clinician_id)`,
)}
${policyBlock(
  "visits",
  "Create own visits",
  `CREATE POLICY "Create own visits" ON public.visits FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = clinician_id AND EXISTS (SELECT 1 FROM public.patients p WHERE p.id = patient_id AND p.clinician_id = (select auth.uid())))`,
)}
CREATE INDEX IF NOT EXISTS visits_patient_idx ON public.visits(patient_id, clinician_id, created_at DESC);
CREATE INDEX IF NOT EXISTS visits_clinician_idx ON public.visits(clinician_id);

-- 0002_patient_portal_and_help_center
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS portal_access boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS patients_portal_email_idx ON public.patients (lower(email)) WHERE portal_access;
${policyBlock(
  "patients",
  "Patients read own portal record",
  `CREATE POLICY "Patients read own portal record" ON public.patients FOR SELECT TO authenticated USING (portal_access AND email <> '' AND lower(email) = lower(coalesce((select auth.jwt()->>'email'), '')) AND (select auth.jwt()->>'aal') = 'aal2')`,
)}
${policyBlock(
  "visits",
  "Patients read own portal visits",
  `CREATE POLICY "Patients read own portal visits" ON public.visits FOR SELECT TO authenticated USING ((select auth.jwt()->>'aal') = 'aal2' AND patient_id IN (SELECT p.id FROM public.patients p WHERE p.portal_access AND p.email <> '' AND lower(p.email) = lower(coalesce((select auth.jwt()->>'email'), ''))))`,
)}

CREATE TABLE IF NOT EXISTS public.support_requests (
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
${policyBlock(
  "support_requests",
  "Read own requests",
  `CREATE POLICY "Read own requests" ON public.support_requests FOR SELECT TO authenticated USING ((select auth.uid()) = user_id)`,
)}
${policyBlock(
  "support_requests",
  "Create own requests",
  `CREATE POLICY "Create own requests" ON public.support_requests FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id AND status = 'open')`,
)}
CREATE INDEX IF NOT EXISTS support_requests_user_idx ON public.support_requests (user_id, created_at DESC);

-- 0003_consult_safety_and_queue
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS weight_kg numeric(5,1),
  ADD COLUMN IF NOT EXISTS allergy_classes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS current_med_ids text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.visits
  ADD COLUMN IF NOT EXISTS vitals jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS diagnoses jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS prescriptions jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.queue_entries (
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
CREATE INDEX IF NOT EXISTS queue_entries_clinician_checked_idx ON public.queue_entries (clinician_id, checked_in_at DESC);
CREATE INDEX IF NOT EXISTS queue_entries_patient_idx ON public.queue_entries (patient_id, clinician_id);
${policyBlock(
  "queue_entries",
  "Read own queue",
  `CREATE POLICY "Read own queue" ON public.queue_entries FOR SELECT TO authenticated USING ((select auth.uid()) = clinician_id)`,
)}
${policyBlock(
  "queue_entries",
  "Add own queue",
  `CREATE POLICY "Add own queue" ON public.queue_entries FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = clinician_id)`,
)}
${policyBlock(
  "queue_entries",
  "Update own queue",
  `CREATE POLICY "Update own queue" ON public.queue_entries FOR UPDATE TO authenticated USING ((select auth.uid()) = clinician_id) WITH CHECK ((select auth.uid()) = clinician_id)`,
)}
${policyBlock(
  "queue_entries",
  "Remove own queue",
  `CREATE POLICY "Remove own queue" ON public.queue_entries FOR DELETE TO authenticated USING ((select auth.uid()) = clinician_id)`,
)}
`;

async function run() {
  const rawUrl =
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL;

  if (!rawUrl) {
    console.log("[db-bootstrap] No Postgres URL in build env; skipping schema bootstrap.");
    return;
  }

  const client = new Client({
    connectionString: sanitizePgUrl(rawUrl),
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 12000,
    statement_timeout: 20000,
  });

  try {
    await client.connect();
    await client.query(KASADOC_SCHEMA_SQL);
    // Notify PostgREST to reload schema cache immediately after DDL changes
    await client.query("NOTIFY pgrst, 'reload schema';");
    console.log("[db-bootstrap] Verified KasaDoc schema and reloaded PostgREST cache.");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[db-bootstrap] Schema bootstrap warning (continuing build): ${msg}`);
  } finally {
    await client.end().catch(() => {});
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` || process.argv[1]?.endsWith("db-bootstrap.mjs")) {
  run();
}
