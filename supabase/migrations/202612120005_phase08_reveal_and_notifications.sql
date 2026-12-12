-- Phase 08 — Reveal Scheduling, Idempotent Activation, get_my_child, and Outbox Retries
-- Security rules:
-- 1. Reveal requires assignments_locked = true.
-- 2. Scheduled automatic trigger and manual admin override invoke the same idempotent activate_reveal_core().
-- 3. get_my_child() derives caller strictly from auth.uid(), requires verified registration + active reveal,
--    and returns ONLY the caller's assigned child's name and registration number (never Mom identity).
-- 4. Reveal notifications are queued transactionally once per verified participant (no reminders).

ALTER TABLE public.event_settings
  ADD COLUMN IF NOT EXISTS reveal_auto_enabled BOOLEAN NOT NULL DEFAULT true;

-- Allow scheduled system triggers to write audit rows with NULL actor_user_id
ALTER TABLE public.admin_audit_logs
  ALTER COLUMN actor_user_id DROP NOT NULL;

-- Admin reveal status (non-mapping metadata only)
CREATE OR REPLACE FUNCTION public.admin_get_reveal_status()
RETURNS TABLE (
  event_name TEXT,
  assignments_locked BOOLEAN,
  reveal_at_utc TIMESTAMPTZ,
  timezone TEXT,
  reveal_auto_enabled BOOLEAN,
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
    es.event_name,
    es.assignments_locked,
    es.reveal_at_utc,
    es.timezone,
    es.reveal_auto_enabled,
    es.reveal_activated_at
  FROM public.event_settings AS es
  WHERE es.singleton = true
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_reveal_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_reveal_status() TO authenticated, service_role;

-- Admin schedule reveal timestamp & IANA timezone (stored as UTC)
CREATE OR REPLACE FUNCTION public.admin_schedule_reveal(
  p_reveal_at_utc TIMESTAMPTZ,
  p_timezone TEXT,
  p_auto_enabled BOOLEAN DEFAULT true
)
RETURNS TABLE (
  reveal_at_utc TIMESTAMPTZ,
  timezone TEXT,
  reveal_auto_enabled BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor RECORD;
  v_event public.event_settings%ROWTYPE;
  v_clean_tz TEXT := trim(COALESCE(p_timezone, ''));
BEGIN
  SELECT * INTO v_actor FROM public.require_event_admin();

  IF v_clean_tz = '' OR NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_clean_tz) THEN
    RAISE EXCEPTION 'INVALID_TIMEZONE: provide a valid IANA timezone name' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_event FROM public.event_settings WHERE singleton = true FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_event.reveal_activated_at IS NOT NULL THEN
    RAISE EXCEPTION 'REVEAL_ALREADY_ACTIVE: reveal has already activated' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.event_settings
  SET
    reveal_at_utc = p_reveal_at_utc,
    timezone = v_clean_tz,
    reveal_auto_enabled = COALESCE(p_auto_enabled, true),
    updated_at = now()
  WHERE id = v_event.id;

  INSERT INTO public.admin_audit_logs (
    actor_user_id, actor_email, action, target_type, target_id, target_label, previous_value, new_value
  )
  VALUES (
    v_actor.actor_user_id,
    v_actor.actor_email,
    'REVEAL_SCHEDULED',
    'event_settings',
    v_event.id,
    v_event.event_name,
    jsonb_build_object(
      'reveal_at_utc', v_event.reveal_at_utc,
      'timezone', v_event.timezone,
      'reveal_auto_enabled', v_event.reveal_auto_enabled
    ),
    jsonb_build_object(
      'reveal_at_utc', p_reveal_at_utc,
      'timezone', v_clean_tz,
      'reveal_auto_enabled', COALESCE(p_auto_enabled, true)
    )
  );

  RETURN QUERY SELECT p_reveal_at_utc, v_clean_tz, COALESCE(p_auto_enabled, true);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_schedule_reveal(TIMESTAMPTZ, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_schedule_reveal(TIMESTAMPTZ, TEXT, BOOLEAN) TO authenticated, service_role;

-- Shared idempotent reveal activation operation (used by both manual override and automatic scheduler)
CREATE OR REPLACE FUNCTION public.activate_reveal_core(
  p_actor_user_id UUID DEFAULT NULL,
  p_actor_email TEXT DEFAULT 'system-scheduler',
  p_trigger_source TEXT DEFAULT 'manual'
)
RETURNS TABLE (
  activated BOOLEAN,
  already_active BOOLEAN,
  reveal_activated_at TIMESTAMPTZ,
  queued_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_event public.event_settings%ROWTYPE;
  v_now TIMESTAMPTZ := now();
  v_queued INTEGER := 0;
BEGIN
  SELECT * INTO v_event FROM public.event_settings WHERE singleton = true FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF NOT v_event.assignments_locked THEN
    RAISE EXCEPTION 'ASSIGNMENTS_NOT_LOCKED: assignments must be validated and locked before reveal'
      USING ERRCODE = 'P0001';
  END IF;

  -- Idempotent exit if reveal is already active
  IF v_event.reveal_activated_at IS NOT NULL THEN
    RETURN QUERY SELECT true, true, v_event.reveal_activated_at, 0;
    RETURN;
  END IF;

  UPDATE public.event_settings
  SET
    reveal_activated_at = v_now,
    reveal_activated_by = p_actor_user_id,
    updated_at = v_now
  WHERE id = v_event.id;

  -- Transactionally enqueue one reveal notification per verified, eligible, registered participant
  WITH inserted AS (
    INSERT INTO public.notification_logs (
      event_id,
      student_id,
      notification_type,
      recipient_email,
      delivery_state,
      attempts
    )
    SELECT
      v_event.id,
      s.id,
      'reveal_notification',
      r.email,
      'queued',
      0
    FROM public.students AS s
    INNER JOIN public.registrations AS r ON r.student_id = s.id
    INNER JOIN public.assignments AS a ON a.event_id = v_event.id AND a.mom_student_id = s.id
    WHERE s.is_eligible = true
      AND r.email_verified_at IS NOT NULL
    ON CONFLICT (event_id, student_id, notification_type) DO NOTHING
    RETURNING id
  )
  SELECT count(*)::INTEGER INTO v_queued FROM inserted;

  INSERT INTO public.admin_audit_logs (
    actor_user_id, actor_email, action, target_type, target_id, target_label, previous_value, new_value
  )
  VALUES (
    p_actor_user_id,
    COALESCE(NULLIF(trim(p_actor_email), ''), 'system-scheduler'),
    'REVEAL_ACTIVATED',
    'event_settings',
    v_event.id,
    v_event.event_name,
    jsonb_build_object('reveal_activated_at', NULL),
    jsonb_build_object(
      'reveal_activated_at', v_now,
      'trigger_source', p_trigger_source,
      'notifications_queued', v_queued
    )
  );

  RETURN QUERY SELECT true, false, v_now, v_queued;
END;
$$;

REVOKE ALL ON FUNCTION public.activate_reveal_core(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_reveal_core(UUID, TEXT, TEXT) TO service_role;

-- Admin manual override wrapper (calls the exact same idempotent activate_reveal_core)
CREATE OR REPLACE FUNCTION public.admin_activate_reveal()
RETURNS TABLE (
  activated BOOLEAN,
  already_active BOOLEAN,
  reveal_activated_at TIMESTAMPTZ,
  queued_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor RECORD;
BEGIN
  SELECT * INTO v_actor FROM public.require_event_admin();
  RETURN QUERY SELECT * FROM public.activate_reveal_core(v_actor.actor_user_id, v_actor.actor_email, 'manual');
END;
$$;

REVOKE ALL ON FUNCTION public.admin_activate_reveal() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_activate_reveal() TO authenticated, service_role;

-- Student reveal result RPC: derives caller strictly from auth.uid(), returns ONLY own assigned child
CREATE OR REPLACE FUNCTION public.get_my_child()
RETURNS TABLE (
  child_name TEXT,
  child_reg_no TEXT,
  reveal_activated_at TIMESTAMPTZ,
  event_name TEXT,
  timezone TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_reg public.registrations%ROWTYPE;
  v_event public.event_settings%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM public.event_settings WHERE singleton = true LIMIT 1;
  IF NOT FOUND OR NOT v_event.assignments_locked OR v_event.reveal_activated_at IS NULL THEN
    RAISE EXCEPTION 'REVEAL_NOT_ACTIVE: reveal has not opened yet' USING ERRCODE = 'P0001';
  END IF;

  SELECT r.*
  INTO v_reg
  FROM public.registrations AS r
  INNER JOIN public.students AS s ON s.id = r.student_id
  WHERE r.user_id = v_uid
    AND r.email_verified_at IS NOT NULL
    AND s.is_eligible = true
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN: verified eligible registration required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    child_stu.full_name AS child_name,
    child_stu.reg_no AS child_reg_no,
    v_event.reveal_activated_at,
    v_event.event_name,
    v_event.timezone
  FROM public.assignments AS a
  INNER JOIN public.students AS child_stu ON child_stu.id = a.child_student_id
  WHERE a.event_id = v_event.id
    AND a.mom_student_id = v_reg.student_id
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_child() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_child() TO authenticated, service_role;

-- Admin retry queue helper: marks failed rows as queued without creating duplicate logical notifications
CREATE OR REPLACE FUNCTION public.admin_retry_failed_notifications(
  p_notification_id UUID DEFAULT NULL
)
RETURNS TABLE (
  requeued_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor RECORD;
  v_count INTEGER := 0;
BEGIN
  SELECT * INTO v_actor FROM public.require_event_admin();

  WITH updated AS (
    UPDATE public.notification_logs
    SET delivery_state = 'queued'
    WHERE delivery_state = 'failed'
      AND (p_notification_id IS NULL OR id = p_notification_id)
    RETURNING id
  )
  SELECT count(*)::INTEGER INTO v_count FROM updated;

  INSERT INTO public.admin_audit_logs (
    actor_user_id, actor_email, action, target_type, target_id, target_label, previous_value, new_value
  )
  VALUES (
    v_actor.actor_user_id,
    v_actor.actor_email,
    'NOTIFICATION_RETRY_REQUESTED',
    'notification_logs',
    p_notification_id,
    COALESCE(p_notification_id::TEXT, 'all_failed'),
    jsonb_build_object('delivery_state', 'failed'),
    jsonb_build_object('requeued_count', v_count)
  );

  RETURN QUERY SELECT v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_retry_failed_notifications(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_retry_failed_notifications(UUID) TO authenticated, service_role;
