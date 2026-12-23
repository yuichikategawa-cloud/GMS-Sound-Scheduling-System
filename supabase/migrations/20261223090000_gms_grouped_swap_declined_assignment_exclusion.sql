-- Keep grouped same-day swap bundles aligned with the live assignment model:
-- declined assignments are not part of either servant's active exchange bundle.
-- Patch the existing private implementations in-place so Staging-only mutex
-- additions and other environment-specific function changes remain intact.
BEGIN;

DO $patch_grouped_swap_declined_assignments$
DECLARE
  v_oid oid;
  v_definition text;
  v_count integer;
  v_old text;
  v_new text;
BEGIN
  v_oid := pg_catalog.to_regprocedure(
    'gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)'
  );
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Required grouped swap creator is missing';
  END IF;
  v_definition := pg_catalog.pg_get_functiondef(v_oid);

  v_old := 'WHERE a.id=p_source_assignment_ids[1] AND a.servant_id=v_requester_id FOR UPDATE;';
  v_new := 'WHERE a.id=p_source_assignment_ids[1] AND a.servant_id=v_requester_id AND a.confirmation_status IS DISTINCT FROM ''declined'' FOR UPDATE;';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap source-assignment guard';
  END IF;

  v_old := $anchor$WHERE a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date
    AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;$anchor$;
  v_new := $anchor$WHERE a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date
    AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND a.confirmation_status IS DISTINCT FROM 'declined'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap requester bundle query';
  END IF;

  v_old := $anchor$WHERE a.id=ANY(p_source_assignment_ids) AND a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;$anchor$;
  v_new := $anchor$WHERE a.id=ANY(p_source_assignment_ids) AND a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND a.confirmation_status IS DISTINCT FROM 'declined'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap selected-source validation';
  END IF;

  v_old := $anchor$WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;$anchor$;
  v_new := $anchor$WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND a.confirmation_status IS DISTINCT FROM 'declined'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=2 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap target bundle queries';
  END IF;


  -- Declined assignments do not create active cross-church conflicts.
  v_old := $anchor$WHERE a.servant_id=v_requester_id
      AND s.service_date=p_target_service_date
      AND s.location_id<>p_target_location_id$anchor$;
  v_new := $anchor$WHERE a.servant_id=v_requester_id
      AND a.confirmation_status IS DISTINCT FROM 'declined'
      AND s.service_date=p_target_service_date
      AND s.location_id<>p_target_location_id$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected requester cross-church guard in grouped swap creator';
  END IF;

  v_old := $anchor$WHERE a.servant_id=p_target_servant_id
      AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id$anchor$;
  v_new := $anchor$WHERE a.servant_id=p_target_servant_id
      AND a.confirmation_status IS DISTINCT FROM 'declined'
      AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected recipient cross-church guard in grouped swap creator';
  END IF;

  EXECUTE v_definition;

  v_oid := pg_catalog.to_regprocedure(
    'gms_internal.admin_execute_grouped_swap_offer(uuid)'
  );
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Required grouped swap administrator executor is missing';
  END IF;
  v_definition := pg_catalog.pg_get_functiondef(v_oid);

  v_old := $anchor$WHERE a.id=ANY(v_source_ids) AND a.servant_id=v_req.requester_servant_id
    AND s.service_date=v_source_schedule.service_date AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();$anchor$;
  v_new := $anchor$WHERE a.id=ANY(v_source_ids) AND a.servant_id=v_req.requester_servant_id
    AND s.service_date=v_source_schedule.service_date AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND a.confirmation_status IS DISTINCT FROM 'declined'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap source count validation';
  END IF;

  v_old := $anchor$WHERE a.servant_id=v_req.requester_servant_id
    AND s.service_date=v_source_schedule.service_date
    AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;$anchor$;
  v_new := $anchor$WHERE a.servant_id=v_req.requester_servant_id
    AND s.service_date=v_source_schedule.service_date
    AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND a.confirmation_status IS DISTINCT FROM 'declined'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap final source-bundle revalidation';
  END IF;

  v_old := 'WHERE i.offer_id=p_offer_id AND a.servant_id IS DISTINCT FROM v_offer.target_servant_id';
  v_new := 'WHERE i.offer_id=p_offer_id AND (a.servant_id IS DISTINCT FROM v_offer.target_servant_id OR a.confirmation_status=''declined'')';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap target-offer integrity guard';
  END IF;

  v_old := 'WHERE a.id IS NULL OR a.servant_id IS DISTINCT FROM v_req.requester_servant_id
      OR s.service_date IS DISTINCT FROM v_source_schedule.service_date';
  v_new := 'WHERE a.id IS NULL OR a.servant_id IS DISTINCT FROM v_req.requester_servant_id
      OR a.confirmation_status = ''declined''
      OR s.service_date IS DISTINCT FROM v_source_schedule.service_date';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap source final-state guard';
  END IF;

  v_old := 'OR a.servant_id IS DISTINCT FROM v_offer.target_servant_id
      OR s.service_date IS DISTINCT FROM v_offer.target_service_date';
  v_new := 'OR a.servant_id IS DISTINCT FROM v_offer.target_servant_id
      OR a.confirmation_status = ''declined''
      OR s.service_date IS DISTINCT FROM v_offer.target_service_date';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap target final-state guard';
  END IF;


  -- Declined assignments are not active same-day conflicts or workload.
  v_old := $anchor$WHERE a.servant_id=v_req.requester_servant_id
      AND s.service_date=v_offer.target_service_date
      AND s.location_id<>v_offer.target_location_id
      AND a.id<>ALL(v_source_ids)$anchor$;
  v_new := $anchor$WHERE a.servant_id=v_req.requester_servant_id
      AND a.confirmation_status IS DISTINCT FROM 'declined'
      AND s.service_date=v_offer.target_service_date
      AND s.location_id<>v_offer.target_location_id
      AND a.id<>ALL(v_source_ids)$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=2 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected requester cross-church guards in grouped swap executor';
  END IF;

  v_old := $anchor$WHERE a.servant_id=v_offer.target_servant_id
      AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id
      AND a.id<>ALL(v_offer.selected_assignment_ids)$anchor$;
  v_new := $anchor$WHERE a.servant_id=v_offer.target_servant_id
      AND a.confirmation_status IS DISTINCT FROM 'declined'
      AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id
      AND a.id<>ALL(v_offer.selected_assignment_ids)$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=2 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected recipient cross-church guards in grouped swap executor';
  END IF;

  v_old := $anchor$JOIN public.assignments retained ON retained.servant_id=v_req.requester_servant_id
        AND retained.id<>ALL(v_source_ids)$anchor$;
  v_new := $anchor$JOIN public.assignments retained ON retained.servant_id=v_req.requester_servant_id
        AND retained.id<>ALL(v_source_ids)
        AND retained.confirmation_status IS DISTINCT FROM 'declined'$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected requester retained-overlap guard';
  END IF;

  v_old := $anchor$JOIN public.assignments retained ON retained.servant_id=v_offer.target_servant_id
        AND retained.id<>ALL(v_offer.selected_assignment_ids)$anchor$;
  v_new := $anchor$JOIN public.assignments retained ON retained.servant_id=v_offer.target_servant_id
        AND retained.id<>ALL(v_offer.selected_assignment_ids)
        AND retained.confirmation_status IS DISTINCT FROM 'declined'$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected recipient retained-overlap guard';
  END IF;

  v_old := $anchor$WHERE a.servant_id=v_req.requester_servant_id
      AND s.service_date IN (v_offer.target_service_date-1,v_offer.target_service_date+1)$anchor$;
  v_new := $anchor$WHERE a.servant_id=v_req.requester_servant_id
      AND a.confirmation_status IS DISTINCT FROM 'declined'
      AND s.service_date IN (v_offer.target_service_date-1,v_offer.target_service_date+1)$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected requester consecutive-day guard';
  END IF;

  v_old := $anchor$WHERE a.servant_id=v_offer.target_servant_id
      AND s.service_date IN (v_source_schedule.service_date-1,v_source_schedule.service_date+1)$anchor$;
  v_new := $anchor$WHERE a.servant_id=v_offer.target_servant_id
      AND a.confirmation_status IS DISTINCT FROM 'declined'
      AND s.service_date IN (v_source_schedule.service_date-1,v_source_schedule.service_date+1)$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected recipient consecutive-day guard';
  END IF;

  v_old := $anchor$WHERE a.servant_id=v_req.requester_servant_id AND s.service_date=v_offer.target_service_date
      AND a.id<>ALL(v_source_ids)$anchor$;
  v_new := $anchor$WHERE a.servant_id=v_req.requester_servant_id AND s.service_date=v_offer.target_service_date
      AND a.id<>ALL(v_source_ids)
      AND a.confirmation_status IS DISTINCT FROM 'declined'$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected requester retained-workload guard';
  END IF;

  v_old := $anchor$WHERE a.servant_id=v_offer.target_servant_id AND s.service_date=v_source_schedule.service_date
      AND a.id<>ALL(v_offer.selected_assignment_ids)$anchor$;
  v_new := $anchor$WHERE a.servant_id=v_offer.target_servant_id AND s.service_date=v_source_schedule.service_date
      AND a.id<>ALL(v_offer.selected_assignment_ids)
      AND a.confirmation_status IS DISTINCT FROM 'declined'$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected recipient retained-workload guard';
  END IF;

  EXECUTE v_definition;

  v_oid := pg_catalog.to_regprocedure(
    'gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])'
  );
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Required grouped swap recipient responder is missing';
  END IF;
  v_definition := pg_catalog.pg_get_functiondef(v_oid);

  v_old := $anchor$WHERE a.servant_id = v_request.requester_servant_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > v_checked_at;$anchor$;
  v_new := $anchor$WHERE a.servant_id = v_request.requester_servant_id
    AND a.confirmation_status IS DISTINCT FROM 'declined'
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > v_checked_at;$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap response source revalidation';
  END IF;

  v_old := $anchor$AND a.servant_id = v_offer.target_servant_id
    AND s.service_date = v_offer.target_service_date
    AND s.location_id = v_offer.target_location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > v_checked_at;$anchor$;
  v_new := $anchor$AND a.servant_id = v_offer.target_servant_id
    AND a.confirmation_status IS DISTINCT FROM 'declined'
    AND s.service_date = v_offer.target_service_date
    AND s.location_id = v_offer.target_location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > v_checked_at;$anchor$;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count=1 THEN
    v_definition := pg_catalog.replace(v_definition,v_old,v_new);
  ELSIF v_count<>0 OR pg_catalog.strpos(v_definition,v_new)=0 THEN
    RAISE EXCEPTION 'Unexpected grouped swap response target revalidation';
  END IF;

  EXECUTE v_definition;
END;
$patch_grouped_swap_declined_assignments$;

COMMIT;
