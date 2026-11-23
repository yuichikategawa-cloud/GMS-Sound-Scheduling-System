-- Rollback-only regression coverage for servant qualification preservation
-- during account consolidation. Run after
-- 20261123130000_gms_merge_servant_qualifications_safely.sql.
--
-- The test temporarily borrows one eligible servant account and changes only
-- its NIJ inside this transaction. ROLLBACK restores the account, source row,
-- target rows, qualifications, audit entries and NIJ.

BEGIN;

DO $qualification_merge_tests$
DECLARE
  v_admin uuid;
  v_user uuid;
  v_source uuid;
  v_target uuid;
  v_nij text;
  v_case record;
  v_expected text[];
  v_actual text[];
  v_count integer;
  v_expected_location_count integer;
BEGIN
  SELECT id INTO v_admin
  FROM public.profiles
  WHERE role = 'admin'
  ORDER BY created_at
  LIMIT 1;

  -- Use an existing servant auth profile that has no member-profile or
  -- roster row, then create a fully synthetic member profile and servant rows
  -- inside this transaction. This avoids borrowing a real servant account
  -- whose historical assignments correctly block account consolidation.
  SELECT p.id INTO v_user
  FROM public.profiles p
  WHERE p.role = 'servant'
    AND NOT EXISTS (SELECT 1 FROM public.member_profiles mp WHERE mp.user_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.servants s WHERE s.auth_user_id = p.id)
  ORDER BY p.created_at
  LIMIT 1;

  IF v_admin IS NULL OR v_user IS NULL THEN
    RAISE EXCEPTION 'An admin and an unlinked servant auth profile are required for isolated rollback testing';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin JWT simulation failed';
  END IF;

  v_nij := 'GMS-QUAL-TEST-' || upper(left(md5(v_user::text), 12));

  INSERT INTO public.member_profiles (
    user_id, full_name, email, gender, date_of_birth, nij, phone_number,
    domicile_area, cg_category, cg_status, cg_number, cg_days, cg_time,
    leader_phone_numbers
  )
  VALUES (
    v_user,
    'GMS Qualification Merge Test',
    'gms-qualification-merge-' || left(md5(v_user::text), 12) || '@example.invalid',
    'Prefer not to say',
    DATE '2000-01-01',
    v_nij,
    '+620000000000',
    'Alam Sutera',
    'Young Adult',
    'Member',
    'GMS-ROLLBACK-TEST',
    ARRAY[]::text[],
    'N/A',
    ARRAY['+620000000000']::text[]
  );

  -- The member-profile trigger may create the account's initial servant row.
  -- Reuse that row as the merge source so the test exercises the real lifecycle.
  SELECT s.id INTO v_source
  FROM public.servants s
  WHERE s.auth_user_id = v_user;

  -- The four cases exercise source-only, target-only, identical and differing
  -- (additive-union) qualification sets. Different roles at one church are
  -- not destructive conflicts: both positive qualifications must survive.
  FOR v_case IN
    SELECT *
    FROM (VALUES
      (1, ARRAY['FOH']::text[], ARRAY[]::text[], '108c8406-394f-44e0-85f7-837046b58844'::uuid, 'FOH'::text, NULL::uuid, NULL::text),
      (2, ARRAY[]::text[], ARRAY['Monitor']::text[], NULL::uuid, NULL::text, 'f92a877c-1248-4732-b5cb-ab8a71f3070c'::uuid, 'Monitor'::text),
      (3, ARRAY['Assistant']::text[], ARRAY['Assistant']::text[], '2c1b1e94-ea77-4d14-9fbf-160c513b4138'::uuid, 'Assistant'::text, '2c1b1e94-ea77-4d14-9fbf-160c513b4138'::uuid, 'Assistant'::text),
      (4, ARRAY['FOH']::text[], ARRAY['Monitor']::text[], '108c8406-394f-44e0-85f7-837046b58844'::uuid, 'FOH'::text, '108c8406-394f-44e0-85f7-837046b58844'::uuid, 'Monitor'::text),
      (5, ARRAY['FOH']::text[], ARRAY[]::text[], NULL::uuid, NULL::text, '108c8406-394f-44e0-85f7-837046b58844'::uuid, 'Monitor'::text)
    ) AS cases(case_no, source_legacy, target_legacy, source_location, source_role, target_location, target_role)
    ORDER BY case_no
  LOOP
    IF v_source IS NULL THEN
      INSERT INTO public.servants(full_name, active, auth_user_id, qualified_roles)
      VALUES (
        'GMS Qualification Merge Source ' || v_case.case_no,
        true,
        v_user,
        v_case.source_legacy
      )
      RETURNING id INTO v_source;
    ELSE
      UPDATE public.servants
         SET qualified_roles = v_case.source_legacy
       WHERE id = v_source;
    END IF;

    DELETE FROM public.servant_location_roles WHERE servant_id = v_source;

    IF v_case.source_location IS NOT NULL THEN
      INSERT INTO public.servant_location_roles(servant_id, location_id, role)
      VALUES (v_source, v_case.source_location, v_case.source_role);
    END IF;

    INSERT INTO public.servants(full_name, active, qualified_roles)
    VALUES (
      'GMS Qualification Merge Target ' || v_case.case_no,
      true,
      v_case.target_legacy
    )
    RETURNING id INTO v_target;

    IF v_case.target_location IS NOT NULL THEN
      INSERT INTO public.servant_location_roles(servant_id, location_id, role)
      VALUES (v_target, v_case.target_location, v_case.target_role);
    END IF;

    v_expected := ARRAY(
      SELECT DISTINCT role
      FROM unnest(v_case.source_legacy || v_case.target_legacy) AS roles(role)
      UNION
      SELECT DISTINCT role
      FROM (
        SELECT v_case.source_role AS role WHERE v_case.source_role IS NOT NULL
        UNION
        SELECT v_case.target_role AS role WHERE v_case.target_role IS NOT NULL
      ) AS location_roles
      ORDER BY role
    );

    PERFORM public.admin_link_servant_account(v_target, v_user, v_nij);

    SELECT qualified_roles INTO v_actual
    FROM public.servants
    WHERE id = v_target;

    IF v_actual IS DISTINCT FROM v_expected THEN
      RAISE EXCEPTION 'Case % lost or incorrectly merged legacy qualification array: expected %, got %',
        v_case.case_no, v_expected, v_actual;
    END IF;

    IF v_case.source_location IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.servant_location_roles
      WHERE servant_id = v_target
        AND location_id = v_case.source_location
        AND role = v_case.source_role
    ) THEN
      RAISE EXCEPTION 'Case % lost the source-only church qualification', v_case.case_no;
    END IF;

    IF v_case.target_location IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.servant_location_roles
      WHERE servant_id = v_target
        AND location_id = v_case.target_location
        AND role = v_case.target_role
    ) THEN
      RAISE EXCEPTION 'Case % lost the target church qualification', v_case.case_no;
    END IF;

    IF v_case.case_no = 3 THEN
      SELECT count(*) INTO v_count
      FROM public.servant_location_roles
      WHERE servant_id = v_target
        AND location_id = v_case.source_location
        AND role = v_case.source_role;
      IF v_count <> 1 THEN
        RAISE EXCEPTION 'Identical source/target qualification was not deduplicated';
      END IF;
    END IF;

    IF v_case.case_no = 4 THEN
      SELECT count(*) INTO v_count
      FROM public.servant_location_roles
      WHERE servant_id = v_target
        AND location_id = v_case.source_location
        AND role IN ('FOH', 'Monitor');
      IF v_count <> 2 THEN
        RAISE EXCEPTION 'Differing source/target qualifications did not merge additively';
      END IF;
    END IF;

    v_expected_location_count :=
      CASE WHEN v_case.source_location IS NULL THEN 0 ELSE 1 END
      + CASE
          WHEN v_case.target_location IS NULL THEN 0
          WHEN v_case.target_location = v_case.source_location
               AND v_case.target_role = v_case.source_role THEN 0
          ELSE 1
        END;

    SELECT count(*) INTO v_count
    FROM public.servant_location_roles
    WHERE servant_id = v_target;

    IF v_count <> v_expected_location_count THEN
      RAISE EXCEPTION 'Case % widened or dropped the church-specific role matrix: expected % rows, got %',
        v_case.case_no, v_expected_location_count, v_count;
    END IF;

    IF EXISTS (SELECT 1 FROM public.servants WHERE id = v_source) THEN
      RAISE EXCEPTION 'Case % did not remove the temporary source row', v_case.case_no;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.audit_logs
      WHERE table_name = 'servants'
        AND record_id = v_source::text
        AND action = 'MERGE_SERVANT_ROW'
        AND old_data->>'id' = v_source::text
        AND new_data->>'merged_into_servant_id' = v_target::text
    ) THEN
      RAISE EXCEPTION 'Case % did not preserve source snapshot and target linkage in audit', v_case.case_no;
    END IF;

    -- Release the account from this test target so the next case can create a
    -- fresh temporary source row for the same synthetic account.
    UPDATE public.servants SET auth_user_id = NULL WHERE id = v_target;
    v_source := NULL;
  END LOOP;

  -- Verify all current servant foreign keys are accounted for: history
  -- references block deletion; self-service/qualification rows are migrated.
  SELECT count(*) INTO v_count
  FROM pg_constraint
  WHERE contype = 'f' AND confrelid = 'public.servants'::regclass;

  IF v_count <> 8 THEN
    RAISE EXCEPTION 'Servant FK inventory changed; review every new reference before allowing source-row deletion (found %)', v_count;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class child ON child.oid = c.conrelid
    JOIN pg_namespace ns ON ns.oid = child.relnamespace
    JOIN unnest(c.conkey) AS key(attnum) ON true
    JOIN pg_attribute a ON a.attrelid = child.oid AND a.attnum = key.attnum
    WHERE c.contype = 'f'
      AND c.confrelid = 'public.servants'::regclass
      AND NOT (
        (ns.nspname = 'public' AND child.relname = 'assignments' AND a.attname = 'servant_id' AND c.confdeltype = 'r')
        OR (ns.nspname = 'public' AND child.relname = 'servant_availability' AND a.attname = 'servant_id' AND c.confdeltype = 'c')
        OR (ns.nspname = 'public' AND child.relname = 'servant_availability_rules' AND a.attname = 'servant_id' AND c.confdeltype = 'c')
        OR (ns.nspname = 'public' AND child.relname = 'servant_location_roles' AND a.attname = 'servant_id' AND c.confdeltype = 'c')
        OR (ns.nspname = 'public' AND child.relname = 'servant_serving_preferences' AND a.attname = 'servant_id' AND c.confdeltype = 'c')
        OR (ns.nspname = 'public' AND child.relname = 'serving_requests' AND a.attname = 'requester_servant_id' AND c.confdeltype = 'c')
        OR (ns.nspname = 'public' AND child.relname = 'serving_requests' AND a.attname = 'target_servant_id' AND c.confdeltype = 'c')
        OR (ns.nspname = 'public' AND child.relname = 'serving_requests' AND a.attname = 'replacement_servant_id' AND c.confdeltype = 'n')
      )
  ) THEN
    RAISE EXCEPTION 'An unreviewed servant foreign-key relationship or delete action exists';
  END IF;

  -- Verify the hardening boundary was not changed by CREATE OR REPLACE:
  -- private implementation remains postgres-owned SECURITY DEFINER with a
  -- pinned path; public endpoint remains SECURITY INVOKER.
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    WHERE p.oid = 'gms_internal.admin_link_servant_account(uuid,uuid,text)'::regprocedure
      AND p.prosecdef
      AND pg_get_userbyid(p.proowner) = 'postgres'
      AND p.proconfig @> ARRAY['search_path=pg_catalog, public, pg_temp']
  ) THEN
    RAISE EXCEPTION 'Private implementation owner, SECURITY DEFINER mode or pinned search_path changed';
  END IF;

  IF (
    SELECT p.prosecdef
    FROM pg_proc p
    WHERE p.oid = 'public.admin_link_servant_account(uuid,uuid,text)'::regprocedure
  ) THEN
    RAISE EXCEPTION 'Public RPC wrapper must remain SECURITY INVOKER';
  END IF;

  IF has_function_privilege('anon', 'public.admin_link_servant_account(uuid,uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous execution was unexpectedly granted';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.admin_link_servant_account(uuid,uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated RPC execution grant was not preserved';
  END IF;

  IF NOT has_function_privilege('authenticated', 'gms_internal.admin_link_servant_account(uuid,uuid,text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'gms_internal.admin_link_servant_account(uuid,uuid,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'gms_internal.admin_link_servant_account(uuid,uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Private implementation ACLs were not preserved';
  END IF;
END;
$qualification_merge_tests$;

ROLLBACK;
