-- Test fixture: restore the current Staging resolver to its pre-clock shape
-- inside the outer test transaction. The caller must ROLLBACK after assertions.
DO $prepare_unpatched_replacement_resolver$
DECLARE
  v_oid oid;
  v_definition text;
  v_declaration text := '  v_checked_at timestamptz;' || E'\n';
  v_assignment text := '  v_checked_at := pg_catalog.clock_timestamp();' || E'\n';
  v_checked_at_count integer;
  v_clock_count integer;
BEGIN
  v_oid := pg_catalog.to_regprocedure(
    'gms_internal.admin_resolve_replacement(uuid,uuid)'
  );
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Staging replacement resolver is missing';
  END IF;

  v_definition := pg_catalog.pg_get_functiondef(v_oid);
  v_checked_at_count :=
    (pg_catalog.length(v_definition)
     - pg_catalog.length(pg_catalog.replace(v_definition, 'v_checked_at', '')))
    / pg_catalog.length('v_checked_at');
  v_clock_count :=
    (pg_catalog.length(v_definition)
     - pg_catalog.length(pg_catalog.replace(v_definition, 'clock_timestamp()', '')))
    / pg_catalog.length('clock_timestamp()');

  IF v_checked_at_count <> 5 OR v_clock_count <> 1 THEN
    RAISE EXCEPTION
      'Expected the known pre-release Staging clock patch (5 markers, 1 clock); found markers=% clocks=%',
      v_checked_at_count, v_clock_count;
  END IF;

  IF pg_catalog.strpos(v_definition, v_declaration) = 0
     OR pg_catalog.strpos(v_definition, v_assignment) = 0
     OR pg_catalog.strpos(v_definition, 'reviewed_at = pg_catalog.now()') = 0 THEN
    RAISE EXCEPTION 'Staging resolver does not match the expected reversible pre-clock fixture';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_declaration, '');
  v_definition := pg_catalog.replace(v_definition, v_assignment, '');
  v_definition := pg_catalog.replace(v_definition, 'v_checked_at', 'pg_catalog.now()');
  EXECUTE v_definition;
END;
$prepare_unpatched_replacement_resolver$;
