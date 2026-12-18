-- Correct grouped same-day swap workload calculations by excluding each
-- servant's outgoing assignments before counting the incoming bundle.
--
-- This is a forward-only, fail-closed patch. It preserves the function's
-- existing authorization, locks, eligibility, conflict checks, notifications,
-- owner and search_path while correcting only the two retained-workload sets.
DO $grouped_swap_workload_exclusion_migration$
DECLARE
  v_function_oid regprocedure;
  v_definition text;
  v_requester_old text := $requester_old$WHERE a.servant_id=v_req.requester_servant_id AND s.service_date=v_offer.target_service_date
      AND a.id<>ALL(v_offer.selected_assignment_ids)
  )+v_selected_count>4 THEN$requester_old$;
  v_requester_new text := $requester_new$WHERE a.servant_id=v_req.requester_servant_id AND s.service_date=v_offer.target_service_date
      AND a.id<>ALL(v_source_ids)
  )+v_selected_count>4 THEN$requester_new$;
  v_recipient_old text := $recipient_old$WHERE a.servant_id=v_offer.target_servant_id AND s.service_date=v_source_schedule.service_date
      AND a.id<>ALL(v_source_ids)
  )+cardinality(v_source_ids)>4 THEN$recipient_old$;
  v_recipient_new text := $recipient_new$WHERE a.servant_id=v_offer.target_servant_id AND s.service_date=v_source_schedule.service_date
      AND a.id<>ALL(v_offer.selected_assignment_ids)
  )+cardinality(v_source_ids)>4 THEN$recipient_new$;
  v_req_old_pos integer;
  v_req_new_pos integer;
  v_rec_old_pos integer;
  v_rec_new_pos integer;
  v_req_old_second integer;
  v_req_new_second integer;
  v_rec_old_second integer;
  v_rec_new_second integer;
BEGIN
  v_function_oid := to_regprocedure('gms_internal.admin_execute_grouped_swap_offer(uuid)');
  IF v_function_oid IS NULL THEN
    RAISE EXCEPTION 'Required private grouped-swap approval function is missing';
  END IF;

  v_definition := pg_get_functiondef(v_function_oid);
  v_req_old_pos := position(v_requester_old IN v_definition);
  v_req_new_pos := position(v_requester_new IN v_definition);
  v_rec_old_pos := position(v_recipient_old IN v_definition);
  v_rec_new_pos := position(v_recipient_new IN v_definition);
  v_req_old_second := CASE WHEN v_req_old_pos=0 THEN 0 ELSE position(v_requester_old IN substring(v_definition FROM v_req_old_pos+length(v_requester_old))) END;
  v_req_new_second := CASE WHEN v_req_new_pos=0 THEN 0 ELSE position(v_requester_new IN substring(v_definition FROM v_req_new_pos+length(v_requester_new))) END;
  v_rec_old_second := CASE WHEN v_rec_old_pos=0 THEN 0 ELSE position(v_recipient_old IN substring(v_definition FROM v_rec_old_pos+length(v_recipient_old))) END;
  v_rec_new_second := CASE WHEN v_rec_new_pos=0 THEN 0 ELSE position(v_recipient_new IN substring(v_definition FROM v_rec_new_pos+length(v_recipient_new))) END;

  IF v_req_old_pos>0 AND v_req_old_second=0
     AND v_rec_old_pos>0 AND v_rec_old_second=0
     AND v_req_new_pos=0 AND v_rec_new_pos=0 THEN
    -- Remove each servant's outgoing block before adding the incoming block
    -- when calculating the final same-day workload.
    v_definition := replace(v_definition,v_requester_old,v_requester_new);
    v_definition := replace(v_definition,v_recipient_old,v_recipient_new);
    EXECUTE v_definition;
  ELSIF v_req_old_pos=0 AND v_rec_old_pos=0
        AND v_req_new_pos>0 AND v_req_new_second=0
        AND v_rec_new_pos>0 AND v_rec_new_second=0 THEN
    NULL; -- already applied; safe for repeated migration-contract tests
  ELSE
    RAISE EXCEPTION 'Grouped-swap workload function definition has unexpected or partially patched anchors';
  END IF;
END;
$grouped_swap_workload_exclusion_migration$;
