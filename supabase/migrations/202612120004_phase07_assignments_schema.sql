-- Phase 07 — Assignment Engine Schema, Atomic Circular Draw, Invariant Validation, Lock & Withdrawal RPCs
-- Security rules:
-- 1. RLS enabled on public.assignments with ZERO grants to PUBLIC, anon, or authenticated.
-- 2. Every admin RPC enforces require_event_admin() and NEVER returns Mom-to-child mappings.
-- 3. Draw generation is serialized via event_settings FOR UPDATE and guarantees one closed cycle.
-- 4. Locked assignments cannot be silently regenerated; withdrawals require audited cycle splice.

ALTER TABLE public.event_settings
  ADD COLUMN IF NOT EXISTS participants_frozen_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS assignments_generated_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS assignments_validated BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS assignments_validated_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS assignments_locked_at TIMESTAMPTZ NULL;

CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.event_settings(id) ON DELETE RESTRICT,
  mom_student_id UUID NOT NULL UNIQUE REFERENCES public.students(id) ON DELETE RESTRICT,
  child_student_id UUID NOT NULL UNIQUE REFERENCES public.students(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT assignments_no_self_check CHECK (mom_student_id <> child_student_id)
);

ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.assignments FROM PUBLIC, anon, authenticated;

-- Internal invariant checker: verifies exact 1-to-1 single closed cycle over eligible verified participants
CREATE OR REPLACE FUNCTION public.verify_assignment_cycle_invariants(p_event_id UUID)
RETURNS TABLE (
  valid BOOLEAN,
  participant_count INTEGER,
  assignment_count INTEGER,
  failure_reason TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expected_ids UUID[];
  v_expected_count INTEGER;
  v_actual_count INTEGER;
  v_self_count INTEGER;
  v_mismatch_count INTEGER;
  v_start_id UUID;
  v_curr_id UUID;
  v_visited_count INTEGER := 0;
  v_visited_ids UUID[] := ARRAY[]::UUID[];
BEGIN
  SELECT array_agg(s.id ORDER BY s.id)
  INTO v_expected_ids
  FROM public.students AS s
  INNER JOIN public.registrations AS r ON r.student_id = s.id
  WHERE s.is_eligible = true
    AND r.email_verified_at IS NOT NULL;

  v_expected_count := COALESCE(array_length(v_expected_ids, 1), 0);

  IF v_expected_count < 2 THEN
    RETURN QUERY SELECT false, v_expected_count, 0, 'MINIMUM_TWO_PARTICIPANTS_REQUIRED';
    RETURN;
  END IF;

  SELECT count(*)::INTEGER
  INTO v_actual_count
  FROM public.assignments AS a
  WHERE a.event_id = p_event_id;

  IF v_actual_count <> v_expected_count THEN
    RETURN QUERY SELECT false, v_expected_count, v_actual_count, 'PARTICIPANT_COUNT_MISMATCH';
    RETURN;
  END IF;

  SELECT count(*)::INTEGER
  INTO v_self_count
  FROM public.assignments AS a
  WHERE a.event_id = p_event_id
    AND a.mom_student_id = a.child_student_id;

  IF v_self_count > 0 THEN
    RETURN QUERY SELECT false, v_expected_count, v_actual_count, 'SELF_ASSIGNMENT_DETECTED';
    RETURN;
  END IF;

  -- Every Mom and every Child must be in the exact eligible verified participant set
  SELECT count(*)::INTEGER
  INTO v_mismatch_count
  FROM public.assignments AS a
  WHERE a.event_id = p_event_id
    AND (
      NOT (a.mom_student_id = ANY(v_expected_ids))
      OR NOT (a.child_student_id = ANY(v_expected_ids))
    );

  IF v_mismatch_count > 0 THEN
    RETURN QUERY SELECT false, v_expected_count, v_actual_count, 'INELIGIBLE_PARTICIPANT_IN_DRAW';
    RETURN;
  END IF;

  -- Traverse from the first participant to confirm a single Hamiltonian cycle of length v_actual_count
  v_start_id := v_expected_ids[1];
  v_curr_id := v_start_id;

  WHILE v_visited_count < v_actual_count LOOP
    IF v_curr_id = ANY(v_visited_ids) THEN
      RETURN QUERY SELECT false, v_expected_count, v_actual_count, 'DISJOINT_SUBCYCLE_DETECTED';
      RETURN;
    END IF;

    v_visited_ids := array_append(v_visited_ids, v_curr_id);
    v_visited_count := v_visited_count + 1;

    SELECT a.child_student_id
    INTO v_curr_id
    FROM public.assignments AS a
    WHERE a.event_id = p_event_id
      AND a.mom_student_id = v_curr_id;

    IF NOT FOUND OR v_curr_id IS NULL THEN
      RETURN QUERY SELECT false, v_expected_count, v_actual_count, 'BROKEN_CYCLE_EDGE';
      RETURN;
    END IF;
  END LOOP;

  IF v_curr_id <> v_start_id THEN
    RETURN QUERY SELECT false, v_expected_count, v_actual_count, 'CYCLE_DID_NOT_CLOSE';
    RETURN;
  END IF;

  RETURN QUERY SELECT true, v_expected_count, v_actual_count, NULL::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_assignment_cycle_invariants(UUID) FROM PUBLIC, anon, authenticated;

-- Admin assignment lifecycle status (returns counts and flags ONLY — zero pairings)
CREATE OR REPLACE FUNCTION public.admin_get_assignment_status()
RETURNS TABLE (
  participants_frozen BOOLEAN,
  participants_frozen_at TIMESTAMPTZ,
  eligible_verified_count BIGINT,
  minimum_required INTEGER,
  assignments_generated BOOLEAN,
  assignments_generated_at TIMESTAMPTZ,
  assignments_validated BOOLEAN,
  assignments_validated_at TIMESTAMPTZ,
  assignments_locked BOOLEAN,
  assignments_locked_at TIMESTAMPTZ,
  assignment_count BIGINT,
  reveal_activated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  PERFORM public.require_event_admin();

  RETURN QUERY
  SELECT
    es.participants_frozen,
    es.participants_frozen_at,
    (
      SELECT count(*)
      FROM public.students AS s
      INNER JOIN public.registrations AS r ON r.student_id = s.id
      WHERE s.is_eligible = true
        AND r.email_verified_at IS NOT NULL
    ) AS eligible_verified_count,
    2 AS minimum_required,
    es.assignments_generated,
    es.assignments_generated_at,
    es.assignments_validated,
    es.assignments_validated_at,
    es.assignments_locked,
    es.assignments_locked_at,
    (SELECT count(*) FROM public.assignments AS a WHERE a.event_id = es.id) AS assignment_count,
    es.reveal_activated_at
  FROM public.event_settings AS es
  WHERE es.singleton = true
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_assignment_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_assignment_status() TO authenticated, service_role;

-- Step 1: Freeze participant roster
CREATE OR REPLACE FUNCTION public.admin_freeze_participants()
RETURNS TABLE (
  participants_frozen BOOLEAN,
  eligible_verified_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor RECORD;
  v_event public.event_settings%ROWTYPE;
  v_count INTEGER;
BEGIN
  SELECT * INTO v_actor FROM public.require_event_admin();

  SELECT * INTO v_event FROM public.event_settings WHERE singleton = true FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_event.participants_frozen THEN
    RAISE EXCEPTION 'ALREADY_FROZEN: participant list is already frozen' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*)::INTEGER
  INTO v_count
  FROM public.students AS s
  INNER JOIN public.registrations AS r ON r.student_id = s.id
  WHERE s.is_eligible = true
    AND r.email_verified_at IS NOT NULL;

  IF v_count < 2 THEN
    RAISE EXCEPTION 'MIN_PARTICIPANTS: at least two eligible verified participants are required'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.event_settings
  SET
    registration_open = false,
    participants_frozen = true,
    participants_frozen_at = now(),
    updated_at = now()
  WHERE id = v_event.id;

  INSERT INTO public.admin_audit_logs (
    actor_user_id, actor_email, action, target_type, target_id, target_label, previous_value, new_value
  )
  VALUES (
    v_actor.actor_user_id,
    v_actor.actor_email,
    'PARTICIPANTS_FROZEN',
    'event_settings',
    v_event.id,
    v_event.event_name,
    jsonb_build_object('participants_frozen', false, 'registration_open', v_event.registration_open),
    jsonb_build_object('participants_frozen', true, 'eligible_verified_count', v_count)
  );

  RETURN QUERY SELECT true, v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_freeze_participants() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_freeze_participants() TO authenticated, service_role;

-- Step 2: Atomic random one-to-one circular permutation draw
CREATE OR REPLACE FUNCTION public.admin_generate_assignments()
RETURNS TABLE (
  assignments_generated BOOLEAN,
  assignment_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor RECORD;
  v_event public.event_settings%ROWTYPE;
  v_shuffled UUID[];
  v_n INTEGER;
  v_idx INTEGER;
  v_check RECORD;
BEGIN
  SELECT * INTO v_actor FROM public.require_event_admin();

  -- Lock event_settings row so concurrent calls cannot create duplicate assignment sets
  SELECT * INTO v_event FROM public.event_settings WHERE singleton = true FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF NOT v_event.participants_frozen THEN
    RAISE EXCEPTION 'NOT_FROZEN: freeze participants before generating assignments' USING ERRCODE = 'P0001';
  END IF;

  IF v_event.assignments_locked THEN
    RAISE EXCEPTION 'ASSIGNMENTS_LOCKED: locked assignments cannot be regenerated' USING ERRCODE = 'P0001';
  END IF;

  IF v_event.assignments_generated OR EXISTS (
    SELECT 1 FROM public.assignments WHERE event_id = v_event.id
  ) THEN
    RAISE EXCEPTION 'ALREADY_GENERATED: assignments already exist and cannot be silently regenerated'
      USING ERRCODE = 'P0001';
  END IF;

  -- CSPRNG shuffle using gen_random_uuid()
  SELECT array_agg(sub.student_id)
  INTO v_shuffled
  FROM (
    SELECT s.id AS student_id
    FROM public.students AS s
    INNER JOIN public.registrations AS r ON r.student_id = s.id
    WHERE s.is_eligible = true
      AND r.email_verified_at IS NOT NULL
    ORDER BY gen_random_uuid()
  ) AS sub;

  v_n := COALESCE(array_length(v_shuffled, 1), 0);
  IF v_n < 2 THEN
    RAISE EXCEPTION 'MIN_PARTICIPANTS: at least two eligible verified participants are required'
      USING ERRCODE = 'P0001';
  END IF;

  FOR v_idx IN 1..v_n LOOP
    INSERT INTO public.assignments (event_id, mom_student_id, child_student_id)
    VALUES (
      v_event.id,
      v_shuffled[v_idx],
      v_shuffled[CASE WHEN v_idx = v_n THEN 1 ELSE v_idx + 1 END]
    );
  END LOOP;

  SELECT * INTO v_check FROM public.verify_assignment_cycle_invariants(v_event.id);
  IF NOT v_check.valid THEN
    RAISE EXCEPTION 'INVARIANT_FAILED: %', COALESCE(v_check.failure_reason, 'UNKNOWN')
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.event_settings
  SET
    assignments_generated = true,
    assignments_generated_at = now(),
    assignments_validated = false,
    assignments_validated_at = NULL,
    updated_at = now()
  WHERE id = v_event.id;

  INSERT INTO public.admin_audit_logs (
    actor_user_id, actor_email, action, target_type, target_id, target_label, previous_value, new_value
  )
  VALUES (
    v_actor.actor_user_id,
    v_actor.actor_email,
    'ASSIGNMENTS_GENERATED',
    'event_settings',
    v_event.id,
    v_event.event_name,
    jsonb_build_object('assignments_generated', false),
    jsonb_build_object('assignments_generated', true, 'assignment_count', v_n)
  );

  RETURN QUERY SELECT true, v_n;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_generate_assignments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_generate_assignments() TO authenticated, service_role;

-- Step 3: Validate cycle invariants explicitly before lock
CREATE OR REPLACE FUNCTION public.admin_validate_assignments()
RETURNS TABLE (
  assignments_validated BOOLEAN,
  participant_count INTEGER,
  assignment_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor RECORD;
  v_event public.event_settings%ROWTYPE;
  v_check RECORD;
BEGIN
  SELECT * INTO v_actor FROM public.require_event_admin();

  SELECT * INTO v_event FROM public.event_settings WHERE singleton = true FOR UPDATE;
  IF NOT FOUND OR NOT v_event.assignments_generated THEN
    RAISE EXCEPTION 'NOT_GENERATED: generate assignments before validation' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_check FROM public.verify_assignment_cycle_invariants(v_event.id);
  IF NOT v_check.valid THEN
    RAISE EXCEPTION 'INVARIANT_FAILED: %', COALESCE(v_check.failure_reason, 'UNKNOWN')
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.event_settings
  SET
    assignments_validated = true,
    assignments_validated_at = now(),
    updated_at = now()
  WHERE id = v_event.id;

  INSERT INTO public.admin_audit_logs (
    actor_user_id, actor_email, action, target_type, target_id, target_label, previous_value, new_value
  )
  VALUES (
    v_actor.actor_user_id,
    v_actor.actor_email,
    'ASSIGNMENTS_VALIDATED',
    'event_settings',
    v_event.id,
    v_event.event_name,
    jsonb_build_object('assignments_validated', v_event.assignments_validated),
    jsonb_build_object('assignments_validated', true, 'assignment_count', v_check.assignment_count)
  );

  RETURN QUERY SELECT true, v_check.participant_count, v_check.assignment_count;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_validate_assignments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_validate_assignments() TO authenticated, service_role;

-- Step 4: Lock assignments before reveal
CREATE OR REPLACE FUNCTION public.admin_lock_assignments()
RETURNS TABLE (
  assignments_locked BOOLEAN,
  assignment_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor RECORD;
  v_event public.event_settings%ROWTYPE;
  v_check RECORD;
BEGIN
  SELECT * INTO v_actor FROM public.require_event_admin();

  SELECT * INTO v_event FROM public.event_settings WHERE singleton = true FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_event.assignments_locked THEN
    RAISE EXCEPTION 'ALREADY_LOCKED: assignments are already locked' USING ERRCODE = 'P0001';
  END IF;

  IF NOT v_event.participants_frozen OR NOT v_event.assignments_generated OR NOT v_event.assignments_validated THEN
    RAISE EXCEPTION 'PREREQUISITES_NOT_MET: participants must be frozen, generated, and validated before locking'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_check FROM public.verify_assignment_cycle_invariants(v_event.id);
  IF NOT v_check.valid THEN
    RAISE EXCEPTION 'INVARIANT_FAILED: %', COALESCE(v_check.failure_reason, 'UNKNOWN')
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.event_settings
  SET
    assignments_locked = true,
    assignments_locked_at = now(),
    updated_at = now()
  WHERE id = v_event.id;

  INSERT INTO public.admin_audit_logs (
    actor_user_id, actor_email, action, target_type, target_id, target_label, previous_value, new_value
  )
  VALUES (
    v_actor.actor_user_id,
    v_actor.actor_email,
    'ASSIGNMENTS_LOCKED',
    'event_settings',
    v_event.id,
    v_event.event_name,
    jsonb_build_object('assignments_locked', false),
    jsonb_build_object('assignments_locked', true, 'assignment_count', v_check.assignment_count)
  );

  RETURN QUERY SELECT true, v_check.assignment_count;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_lock_assignments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_lock_assignments() TO authenticated, service_role;

-- Controlled, audited post-draw withdrawal resolution via atomic local cycle splice (no regeneration, no mapping exposure)
CREATE OR REPLACE FUNCTION public.admin_resolve_post_lock_withdrawal(
  p_student_id UUID,
  p_reason TEXT
)
RETURNS TABLE (
  resolved BOOLEAN,
  remaining_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor RECORD;
  v_event public.event_settings%ROWTYPE;
  v_student public.students%ROWTYPE;
  v_prev_mom UUID;
  v_next_child UUID;
  v_total_assignments INTEGER;
  v_check RECORD;
  v_clean_reason TEXT := trim(COALESCE(p_reason, ''));
BEGIN
  SELECT * INTO v_actor FROM public.require_event_admin();

  IF length(v_clean_reason) < 5 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: provide an audit reason of at least 5 characters'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_event FROM public.event_settings WHERE singleton = true FOR UPDATE;
  IF NOT FOUND OR NOT v_event.assignments_generated THEN
    RAISE EXCEPTION 'NO_DRAW: assignments have not been generated' USING ERRCODE = 'P0001';
  END IF;

  IF v_event.reveal_activated_at IS NOT NULL THEN
    RAISE EXCEPTION 'REVEAL_ALREADY_ACTIVE: cannot withdraw after reveal activation'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_student FROM public.students WHERE id = p_student_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: student not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*)::INTEGER
  INTO v_total_assignments
  FROM public.assignments
  WHERE event_id = v_event.id;

  IF v_total_assignments < 3 THEN
    RAISE EXCEPTION 'MIN_PARTICIPANTS: withdrawal would leave fewer than two participants'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT a.mom_student_id
  INTO v_prev_mom
  FROM public.assignments AS a
  WHERE a.event_id = v_event.id
    AND a.child_student_id = p_student_id
  FOR UPDATE;

  SELECT a.child_student_id
  INTO v_next_child
  FROM public.assignments AS a
  WHERE a.event_id = v_event.id
    AND a.mom_student_id = p_student_id
  FOR UPDATE;

  IF v_prev_mom IS NULL OR v_next_child IS NULL OR v_prev_mom = v_next_child THEN
    RAISE EXCEPTION 'NOT_IN_DRAW: participant is not an active member of the cycle'
      USING ERRCODE = 'P0001';
  END IF;

  -- Remove withdrawn edges and splice prev_mom -> next_child atomically
  DELETE FROM public.assignments
  WHERE event_id = v_event.id
    AND (mom_student_id = p_student_id OR child_student_id = p_student_id);

  INSERT INTO public.assignments (event_id, mom_student_id, child_student_id)
  VALUES (v_event.id, v_prev_mom, v_next_child);

  UPDATE public.students
  SET is_eligible = false, updated_at = now()
  WHERE id = p_student_id;

  SELECT * INTO v_check FROM public.verify_assignment_cycle_invariants(v_event.id);
  IF NOT v_check.valid THEN
    RAISE EXCEPTION 'INVARIANT_FAILED: %', COALESCE(v_check.failure_reason, 'UNKNOWN')
      USING ERRCODE = 'P0001';
  END IF;

  -- Audit ONLY operational fact & reg_no; never store prev_mom or next_child
  INSERT INTO public.admin_audit_logs (
    actor_user_id, actor_email, action, target_type, target_id, target_label, previous_value, new_value
  )
  VALUES (
    v_actor.actor_user_id,
    v_actor.actor_email,
    'WITHDRAWAL_RESOLVED',
    'student',
    v_student.id,
    v_student.reg_no,
    jsonb_build_object('is_eligible', true, 'in_draw', true),
    jsonb_build_object('is_eligible', false, 'remaining_participants', v_check.assignment_count, 'reason', v_clean_reason)
  );

  RETURN QUERY SELECT true, v_check.assignment_count;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_resolve_post_lock_withdrawal(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_resolve_post_lock_withdrawal(UUID, TEXT) TO authenticated, service_role;
