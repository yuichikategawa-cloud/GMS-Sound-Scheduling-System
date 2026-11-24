-- Production release: consolidate overlapping permissive RLS policies after successful Staging rehearsal.
-- Scope: 10 tables / 17 Advisor findings. Apply only after final Production preflight.
-- The two intentionally restricted no-policy tables and pg_net are intentionally untouched.

DO $$
DECLARE
  expected_count integer;
BEGIN
  SELECT count(*) INTO expected_count
  FROM pg_policies
  WHERE schemaname = 'public'
    AND (
      (tablename = 'assignments' AND policyname IN ('admins manage assignments','servants confirm own assignment','users read published assignments'))
      OR (tablename = 'locations' AND policyname IN ('admins manage locations','authenticated read locations'))
      OR (tablename = 'member_profiles' AND policyname IN ('admins manage member profiles','member profiles read own or admin','members insert own profile','members update own profile'))
      OR (tablename = 'schedules' AND policyname IN ('admins manage schedules','users read published schedules'))
      OR (tablename = 'servant_availability' AND policyname IN ('admins manage availability','servants manage own availability','users read own availability'))
      OR (tablename = 'servants' AND policyname IN ('admins manage servants','authenticated read servants'))
      OR (tablename = 'service_templates' AND policyname IN ('admins manage templates','authenticated read templates'))
      OR (tablename = 'serving_request_reads' AND policyname IN ('servants manage own request receipts','users read own serving request receipts'))
      OR (tablename = 'serving_requests' AND policyname IN ('admins manage serving requests','servants create own serving requests','servants read own serving requests'))
      OR (tablename = 'system_settings' AND policyname IN ('admins manage system settings','authenticated read system settings'))
    );
  IF expected_count <> 25 THEN
    RAISE EXCEPTION 'RLS policy precondition failed: expected 25 known policies, found %; no policies changed', expected_count;
  END IF;
END $$;

-- assignments: merge admin + published reads and admin + owner confirmation updates.
DROP POLICY "admins manage assignments" ON public.assignments;
DROP POLICY "servants confirm own assignment" ON public.assignments;
DROP POLICY "users read published assignments" ON public.assignments;
CREATE POLICY "users read published assignments" ON public.assignments
  FOR SELECT TO authenticated
  USING (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.schedules s
      WHERE s.id = assignments.schedule_id AND s.status = 'published'
    )
  );
CREATE POLICY "admins and servants update assignments" ON public.assignments
  FOR UPDATE TO authenticated
  USING (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id = assignments.servant_id AND s.auth_user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id = assignments.servant_id AND s.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "admins insert assignments" ON public.assignments
  FOR INSERT TO authenticated WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins delete assignments" ON public.assignments
  FOR DELETE TO authenticated USING (gms_internal.is_admin());

-- locations: authenticated read is already unrestricted; admin writes remain admin-only.
DROP POLICY "admins manage locations" ON public.locations;
CREATE POLICY "admins insert locations" ON public.locations
  FOR INSERT TO authenticated WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins update locations" ON public.locations
  FOR UPDATE TO authenticated USING (gms_internal.is_admin()) WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins delete locations" ON public.locations
  FOR DELETE TO authenticated USING (gms_internal.is_admin());

-- member_profiles: combine admin and self predicates per command.
DROP POLICY "admins manage member profiles" ON public.member_profiles;
DROP POLICY "member profiles read own or admin" ON public.member_profiles;
DROP POLICY "members insert own profile" ON public.member_profiles;
DROP POLICY "members update own profile" ON public.member_profiles;
CREATE POLICY "members and admins read member profiles" ON public.member_profiles
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR gms_internal.is_admin());
CREATE POLICY "members and admins insert member profiles" ON public.member_profiles
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) OR gms_internal.is_admin());
CREATE POLICY "members and admins update member profiles" ON public.member_profiles
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR gms_internal.is_admin())
  WITH CHECK (user_id = (SELECT auth.uid()) OR gms_internal.is_admin());
CREATE POLICY "admins delete member profiles" ON public.member_profiles
  FOR DELETE TO authenticated USING (gms_internal.is_admin());

-- schedules: combine admin and published read access; retain admin-only writes.
DROP POLICY "admins manage schedules" ON public.schedules;
DROP POLICY "users read published schedules" ON public.schedules;
CREATE POLICY "users read published schedules" ON public.schedules
  FOR SELECT TO authenticated
  USING (gms_internal.is_admin() OR status = 'published');
CREATE POLICY "admins insert schedules" ON public.schedules
  FOR INSERT TO authenticated WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins update schedules" ON public.schedules
  FOR UPDATE TO authenticated USING (gms_internal.is_admin()) WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins delete schedules" ON public.schedules
  FOR DELETE TO authenticated USING (gms_internal.is_admin());

-- servant_availability: combine admin and own-servant access for each command.
DROP POLICY "admins manage availability" ON public.servant_availability;
DROP POLICY "servants manage own availability" ON public.servant_availability;
DROP POLICY "users read own availability" ON public.servant_availability;
CREATE POLICY "users read own availability" ON public.servant_availability
  FOR SELECT TO authenticated
  USING (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id = servant_availability.servant_id AND s.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "admins and servants insert availability" ON public.servant_availability
  FOR INSERT TO authenticated
  WITH CHECK (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id = servant_availability.servant_id AND s.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "admins and servants update availability" ON public.servant_availability
  FOR UPDATE TO authenticated
  USING (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id = servant_availability.servant_id AND s.auth_user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id = servant_availability.servant_id AND s.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "admins and servants delete availability" ON public.servant_availability
  FOR DELETE TO authenticated
  USING (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id = servant_availability.servant_id AND s.auth_user_id = (SELECT auth.uid())
    )
  );

-- servants: authenticated read is already unrestricted; admin writes remain admin-only.
DROP POLICY "admins manage servants" ON public.servants;
CREATE POLICY "admins insert servants" ON public.servants
  FOR INSERT TO authenticated WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins update servants" ON public.servants
  FOR UPDATE TO authenticated USING (gms_internal.is_admin()) WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins delete servants" ON public.servants
  FOR DELETE TO authenticated USING (gms_internal.is_admin());

-- service_templates: authenticated read is already unrestricted; admin writes remain admin-only.
DROP POLICY "admins manage templates" ON public.service_templates;
CREATE POLICY "admins insert templates" ON public.service_templates
  FOR INSERT TO authenticated WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins update templates" ON public.service_templates
  FOR UPDATE TO authenticated USING (gms_internal.is_admin()) WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins delete templates" ON public.service_templates
  FOR DELETE TO authenticated USING (gms_internal.is_admin());

-- serving_request_reads: SELECT is exactly the own-user predicate; writes retain the stricter requester ownership rule.
DROP POLICY "servants manage own request receipts" ON public.serving_request_reads;
DROP POLICY "users read own serving request receipts" ON public.serving_request_reads;
CREATE POLICY "users read own serving request receipts" ON public.serving_request_reads
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "servants insert own request receipts" ON public.serving_request_reads
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.serving_requests r
      JOIN public.servants s ON s.id = r.requester_servant_id
      WHERE r.id = serving_request_reads.request_id
        AND s.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "servants update own request receipts" ON public.serving_request_reads
  FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.serving_requests r
      JOIN public.servants s ON s.id = r.requester_servant_id
      WHERE r.id = serving_request_reads.request_id
        AND s.auth_user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.serving_requests r
      JOIN public.servants s ON s.id = r.requester_servant_id
      WHERE r.id = serving_request_reads.request_id
        AND s.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "servants delete own request receipts" ON public.serving_request_reads
  FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.serving_requests r
      JOIN public.servants s ON s.id = r.requester_servant_id
      WHERE r.id = serving_request_reads.request_id
        AND s.auth_user_id = (SELECT auth.uid())
    )
  );

-- serving_requests: combine admin + requester reads/creates; admin-only update/delete remain.
DROP POLICY "admins manage serving requests" ON public.serving_requests;
DROP POLICY "servants create own serving requests" ON public.serving_requests;
DROP POLICY "servants read own serving requests" ON public.serving_requests;
CREATE POLICY "admins and servants read serving requests" ON public.serving_requests
  FOR SELECT TO authenticated
  USING (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id = serving_requests.requester_servant_id AND s.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "admins and servants insert serving requests" ON public.serving_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id = serving_requests.requester_servant_id AND s.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "admins update serving requests" ON public.serving_requests
  FOR UPDATE TO authenticated USING (gms_internal.is_admin()) WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins delete serving requests" ON public.serving_requests
  FOR DELETE TO authenticated USING (gms_internal.is_admin());

-- system_settings: authenticated read is already unrestricted; admin writes remain admin-only.
DROP POLICY "admins manage system settings" ON public.system_settings;
CREATE POLICY "admins insert system settings" ON public.system_settings
  FOR INSERT TO authenticated WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins update system settings" ON public.system_settings
  FOR UPDATE TO authenticated USING (gms_internal.is_admin()) WITH CHECK (gms_internal.is_admin());
CREATE POLICY "admins delete system settings" ON public.system_settings
  FOR DELETE TO authenticated USING (gms_internal.is_admin());
