-- Phase 06 — Admin Roles, Audit Logs, Verified Email Correction, and Admin RPCs
-- Security rules:
-- 1. Admin role is verified server-side against public.admin_roles via auth.uid().
-- 2. Admin RPCs and tables never expose Mom-to-child assignment mappings.
-- 3. Email correction preserves student_id, registration_id, and user_id, requires
--    new-address verification before replacing registrations.email, and is audited.

-- 1. Admin role assignments (server-only table)
CREATE TABLE IF NOT EXISTS public.admin_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'event_admin' CHECK (role IN ('event_admin')),
  granted_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Operational audit logs (no assignment relationships stored)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID NULL,
  target_label TEXT NULL,
  previous_value JSONB NULL,
  new_value JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx
  ON public.admin_audit_logs (created_at DESC);

-- 3. Pending email correction tokens (single-use, hashed)
CREATE TABLE IF NOT EXISTS public.email_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES public.registrations(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  requested_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  old_email TEXT NOT NULL,
  new_email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS registrations_pending_email_lower_uidx
  ON public.registrations (lower(trim(pending_email)))
  WHERE pending_email IS NOT NULL;

-- Enable RLS and revoke direct table access
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_change_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_roles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.admin_audit_logs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.email_change_requests FROM PUBLIC, anon, authenticated;

-- Check if authenticated caller holds an admin role
CREATE OR REPLACE FUNCTION public.is_current_user_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_roles AS ar
    WHERE ar.user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_user_admin() TO authenticated, service_role;

-- Internal guard helper for SECURITY DEFINER admin RPCs
CREATE OR REPLACE FUNCTION public.require_event_admin()
RETURNS TABLE (
  actor_user_id UUID,
  actor_email TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.admin_roles AS ar WHERE ar.user_id = v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: administrator role required' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(u.email, 'admin')
  INTO v_email
  FROM auth.users AS u
  WHERE u.id = v_uid;

  RETURN QUERY SELECT v_uid, COALESCE(v_email, 'admin');
END;
$$;

REVOKE ALL ON FUNCTION public.require_event_admin() FROM PUBLIC, anon, authenticated;

-- Admin overview counts & event state (never queries assignments)
CREATE OR REPLACE FUNCTION public.admin_get_overview()
RETURNS TABLE (
  event_name TEXT,
  registration_open BOOLEAN,
  participants_frozen BOOLEAN,
  assignments_generated BOOLEAN,
  assignments_locked BOOLEAN,
  reveal_at_utc TIMESTAMPTZ,
  timezone TEXT,
  reveal_activated_at TIMESTAMPTZ,
  eligible_count BIGINT,
  registered_count BIGINT,
  verified_count BIGINT,
  pending_verification_count BIGINT,
  notifications_sent BIGINT,
  notifications_pending BIGINT,
  notifications_failed BIGINT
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
    es.registration_open,
    es.participants_frozen,
    es.assignments_generated,
    es.assignments_locked,
    es.reveal_at_utc,
    es.timezone,
    es.reveal_activated_at,
    (SELECT count(*) FROM public.students AS s WHERE s.is_eligible = true) AS eligible_count,
    (SELECT count(*) FROM public.registrations) AS registered_count,
    (SELECT count(*) FROM public.registrations AS r WHERE r.email_verified_at IS NOT NULL) AS verified_count,
    (
      SELECT count(*)
      FROM public.registrations AS r
      WHERE r.email_verified_at IS NULL OR r.pending_email IS NOT NULL
    ) AS pending_verification_count,
    (SELECT count(*) FROM public.notification_logs AS nl WHERE nl.delivery_state = 'sent') AS notifications_sent,
    (SELECT count(*) FROM public.notification_logs AS nl WHERE nl.delivery_state = 'queued') AS notifications_pending,
    (SELECT count(*) FROM public.notification_logs AS nl WHERE nl.delivery_state = 'failed') AS notifications_failed
  FROM public.event_settings AS es
  WHERE es.singleton = true
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_overview() TO authenticated, service_role;

-- Admin student list with search, verification filter, and pagination (no assignment data)
CREATE OR REPLACE FUNCTION public.admin_list_students(
  p_search TEXT DEFAULT '',
  p_verification_filter TEXT DEFAULT 'all',
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 10
)
RETURNS TABLE (
  student_id UUID,
  reg_no TEXT,
  full_name TEXT,
  is_eligible BOOLEAN,
  registration_id UUID,
  email TEXT,
  pending_email TEXT,
  is_locked BOOLEAN,
  email_verified BOOLEAN,
  registered_at TIMESTAMPTZ,
  total_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_search TEXT := lower(trim(COALESCE(p_search, '')));
  v_filter TEXT := COALESCE(NULLIF(trim(p_verification_filter), ''), 'all');
  v_page INTEGER := GREATEST(1, COALESCE(p_page, 1));
  v_size INTEGER := LEAST(100, GREATEST(1, COALESCE(p_page_size, 10)));
  v_offset INTEGER := (v_page - 1) * v_size;
BEGIN
  PERFORM public.require_event_admin();

  RETURN QUERY
  WITH filtered AS (
    SELECT
      s.id AS student_id,
      s.reg_no,
      s.full_name,
      s.is_eligible,
      r.id AS registration_id,
      r.email,
      r.pending_email,
      COALESCE(r.is_locked, false) AS is_locked,
      (r.email_verified_at IS NOT NULL) AS email_verified,
      r.registered_at
    FROM public.students AS s
    LEFT JOIN public.registrations AS r ON r.student_id = s.id
    WHERE (
      v_search = ''
      OR lower(s.reg_no) LIKE '%' || v_search || '%'
      OR lower(s.full_name) LIKE '%' || v_search || '%'
      OR lower(COALESCE(r.email, '')) LIKE '%' || v_search || '%'
      OR lower(COALESCE(r.pending_email, '')) LIKE '%' || v_search || '%'
    )
    AND (
      v_filter = 'all'
      OR (v_filter = 'verified' AND r.id IS NOT NULL AND r.email_verified_at IS NOT NULL AND r.pending_email IS NULL)
      OR (v_filter = 'pending' AND r.id IS NOT NULL AND (r.email_verified_at IS NULL OR r.pending_email IS NOT NULL))
      OR (v_filter = 'not_registered' AND r.id IS NULL)
    )
  )
  SELECT
    f.student_id,
    f.reg_no,
    f.full_name,
    f.is_eligible,
    f.registration_id,
    f.email,
    f.pending_email,
    f.is_locked,
    f.email_verified,
    f.registered_at,
    count(*) OVER () AS total_count
  FROM filtered AS f
  ORDER BY f.reg_no ASC
  LIMIT v_size
  OFFSET v_offset;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_students(TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_students(TEXT, TEXT, INTEGER, INTEGER) TO authenticated, service_role;

-- Admin eligibility update (blocked once participants are frozen or assignments locked)
CREATE OR REPLACE FUNCTION public.admin_set_student_eligibility(
  p_student_id UUID,
  p_is_eligible BOOLEAN
)
RETURNS TABLE (
  student_id UUID,
  reg_no TEXT,
  is_eligible BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor RECORD;
  v_event public.event_settings%ROWTYPE;
  v_student public.students%ROWTYPE;
BEGIN
  SELECT * INTO v_actor FROM public.require_event_admin();

  SELECT * INTO v_event FROM public.event_settings WHERE singleton = true FOR SHARE;
  IF v_event.participants_frozen OR v_event.assignments_locked THEN
    RAISE EXCEPTION 'ROSTER_FROZEN: cannot modify eligibility after participants are frozen'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_student FROM public.students WHERE id = p_student_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: student record not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_student.is_eligible IS DISTINCT FROM p_is_eligible THEN
    UPDATE public.students
    SET is_eligible = p_is_eligible, updated_at = now()
    WHERE id = p_student_id;

    INSERT INTO public.admin_audit_logs (
      actor_user_id,
      actor_email,
      action,
      target_type,
      target_id,
      target_label,
      previous_value,
      new_value
    )
    VALUES (
      v_actor.actor_user_id,
      v_actor.actor_email,
      'ELIGIBILITY_UPDATED',
      'student',
      v_student.id,
      v_student.reg_no,
      jsonb_build_object('is_eligible', v_student.is_eligible),
      jsonb_build_object('is_eligible', p_is_eligible)
    );
  END IF;

  RETURN QUERY SELECT v_student.id, v_student.reg_no, p_is_eligible;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_student_eligibility(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_student_eligibility(UUID, BOOLEAN) TO authenticated, service_role;

-- Admin request pending email correction (called by Edge Function via user JWT or service_role)
CREATE OR REPLACE FUNCTION public.admin_request_email_correction(
  p_student_id UUID,
  p_new_email TEXT,
  p_token_hash TEXT,
  p_expires_at TIMESTAMPTZ,
  p_actor_user_id UUID DEFAULT NULL,
  p_actor_email TEXT DEFAULT NULL
)
RETURNS TABLE (
  request_id UUID,
  registration_id UUID,
  student_id UUID,
  reg_no TEXT,
  full_name TEXT,
  old_email TEXT,
  pending_email TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor_id UUID;
  v_actor_email TEXT;
  v_norm_email TEXT := lower(trim(COALESCE(p_new_email, '')));
  v_reg public.registrations%ROWTYPE;
  v_student public.students%ROWTYPE;
  v_request_id UUID;
BEGIN
  IF p_actor_user_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.admin_roles AS ar WHERE ar.user_id = p_actor_user_id) THEN
      RAISE EXCEPTION 'FORBIDDEN: administrator role required' USING ERRCODE = '42501';
    END IF;
    v_actor_id := p_actor_user_id;
    v_actor_email := COALESCE(p_actor_email, 'admin');
  ELSE
    SELECT actor_user_id, actor_email INTO v_actor_id, v_actor_email FROM public.require_event_admin();
  END IF;

  IF v_norm_email = '' OR p_token_hash IS NULL OR trim(p_token_hash) = '' THEN
    RAISE EXCEPTION 'INVALID_INPUT: new email and token hash required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_student FROM public.students WHERE id = p_student_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: student record not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_reg FROM public.registrations WHERE registrations.student_id = p_student_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_REGISTERED: student has no registration to update' USING ERRCODE = 'P0002';
  END IF;

  IF lower(trim(v_reg.email)) = v_norm_email THEN
    RAISE EXCEPTION 'SAME_EMAIL: new email matches current email' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.registrations AS r
    WHERE r.id <> v_reg.id
      AND (lower(trim(r.email)) = v_norm_email OR lower(trim(COALESCE(r.pending_email, ''))) = v_norm_email)
  ) THEN
    RAISE EXCEPTION 'EMAIL_IN_USE: replacement email is already claimed or pending' USING ERRCODE = '23505';
  END IF;

  -- Store new email as pending; keep old email authoritative until verification
  UPDATE public.registrations
  SET pending_email = v_norm_email, updated_at = now()
  WHERE id = v_reg.id;

  INSERT INTO public.email_change_requests (
    registration_id,
    student_id,
    user_id,
    requested_by,
    old_email,
    new_email,
    token_hash,
    expires_at
  )
  VALUES (
    v_reg.id,
    v_student.id,
    v_reg.user_id,
    v_actor_id,
    v_reg.email,
    v_norm_email,
    p_token_hash,
    p_expires_at
  )
  RETURNING id INTO v_request_id;

  INSERT INTO public.admin_audit_logs (
    actor_user_id,
    actor_email,
    action,
    target_type,
    target_id,
    target_label,
    previous_value,
    new_value
  )
  VALUES (
    v_actor_id,
    v_actor_email,
    'EMAIL_CORRECTION_REQUESTED',
    'registration',
    v_reg.id,
    v_student.reg_no,
    jsonb_build_object('email', v_reg.email),
    jsonb_build_object('pending_email', v_norm_email)
  );

  RETURN QUERY
  SELECT v_request_id, v_reg.id, v_student.id, v_student.reg_no, v_student.full_name, v_reg.email, v_norm_email;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_request_email_correction(UUID, TEXT, TEXT, TIMESTAMPTZ, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_request_email_correction(UUID, TEXT, TEXT, TIMESTAMPTZ, UUID, TEXT) TO service_role;

-- Finalize verified email correction (service_role only; preserves student_id, registration_id, user_id)
CREATE OR REPLACE FUNCTION public.finalize_email_correction(p_token_hash TEXT)
RETURNS TABLE (
  ok BOOLEAN,
  student_id UUID,
  user_id UUID,
  reg_no TEXT,
  new_email TEXT,
  error_code TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_req public.email_change_requests%ROWTYPE;
  v_reg public.registrations%ROWTYPE;
  v_student public.students%ROWTYPE;
BEGIN
  SELECT * INTO v_req
  FROM public.email_change_requests
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, 'INVALID_TOKEN';
    RETURN;
  END IF;

  IF v_req.verified_at IS NOT NULL THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, 'ALREADY_USED';
    RETURN;
  END IF;

  IF v_req.expires_at <= now() THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, 'TOKEN_EXPIRED';
    RETURN;
  END IF;

  SELECT * INTO v_reg FROM public.registrations WHERE id = v_req.registration_id FOR UPDATE;
  SELECT * INTO v_student FROM public.students WHERE id = v_req.student_id;

  IF EXISTS (
    SELECT 1 FROM public.registrations AS r
    WHERE r.id <> v_reg.id AND lower(trim(r.email)) = lower(trim(v_req.new_email))
  ) THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, 'EMAIL_CONFLICT';
    RETURN;
  END IF;

  UPDATE public.registrations
  SET
    email = v_req.new_email,
    pending_email = NULL,
    email_verified_at = now(),
    updated_at = now()
  WHERE id = v_reg.id;

  UPDATE public.email_change_requests
  SET verified_at = now()
  WHERE id = v_req.id;

  INSERT INTO public.admin_audit_logs (
    actor_user_id,
    actor_email,
    action,
    target_type,
    target_id,
    target_label,
    previous_value,
    new_value
  )
  VALUES (
    v_req.requested_by,
    'verified-link',
    'EMAIL_CORRECTION_VERIFIED',
    'registration',
    v_reg.id,
    v_student.reg_no,
    jsonb_build_object('email', v_req.old_email),
    jsonb_build_object('email', v_req.new_email)
  );

  RETURN QUERY SELECT true, v_student.id, v_reg.user_id, v_student.reg_no, v_req.new_email, NULL::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_email_correction(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_email_correction(TEXT) TO service_role;

-- Admin notification queue inspection (no assignment mappings)
CREATE OR REPLACE FUNCTION public.admin_list_notifications(
  p_status_filter TEXT DEFAULT 'all',
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  student_id UUID,
  reg_no TEXT,
  full_name TEXT,
  notification_type TEXT,
  recipient_email TEXT,
  delivery_state TEXT,
  attempts INTEGER,
  last_error TEXT,
  created_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  total_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_filter TEXT := COALESCE(NULLIF(trim(p_status_filter), ''), 'all');
  v_page INTEGER := GREATEST(1, COALESCE(p_page, 1));
  v_size INTEGER := LEAST(100, GREATEST(1, COALESCE(p_page_size, 10)));
  v_offset INTEGER := (v_page - 1) * v_size;
BEGIN
  PERFORM public.require_event_admin();

  RETURN QUERY
  WITH filtered AS (
    SELECT
      nl.id,
      nl.student_id,
      s.reg_no,
      s.full_name,
      nl.notification_type,
      nl.recipient_email,
      nl.delivery_state,
      nl.attempts,
      nl.last_error,
      nl.created_at,
      nl.sent_at
    FROM public.notification_logs AS nl
    INNER JOIN public.students AS s ON s.id = nl.student_id
    WHERE v_filter = 'all' OR nl.delivery_state = v_filter
  )
  SELECT
    f.id,
    f.student_id,
    f.reg_no,
    f.full_name,
    f.notification_type,
    f.recipient_email,
    f.delivery_state,
    f.attempts,
    f.last_error,
    f.created_at,
    f.sent_at,
    count(*) OVER () AS total_count
  FROM filtered AS f
  ORDER BY f.created_at DESC
  LIMIT v_size
  OFFSET v_offset;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_notifications(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_notifications(TEXT, INTEGER, INTEGER) TO authenticated, service_role;

-- Admin audit log listing (date, actor, action filters; no assignment relationships)
CREATE OR REPLACE FUNCTION public.admin_list_audit_logs(
  p_date DATE DEFAULT NULL,
  p_actor_query TEXT DEFAULT '',
  p_action_filter TEXT DEFAULT 'all',
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  actor_email TEXT,
  action TEXT,
  target_type TEXT,
  target_label TEXT,
  previous_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ,
  total_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor_q TEXT := lower(trim(COALESCE(p_actor_query, '')));
  v_action TEXT := COALESCE(NULLIF(trim(p_action_filter), ''), 'all');
  v_page INTEGER := GREATEST(1, COALESCE(p_page, 1));
  v_size INTEGER := LEAST(100, GREATEST(1, COALESCE(p_page_size, 10)));
  v_offset INTEGER := (v_page - 1) * v_size;
BEGIN
  PERFORM public.require_event_admin();

  RETURN QUERY
  WITH filtered AS (
    SELECT
      al.id,
      al.actor_email,
      al.action,
      al.target_type,
      al.target_label,
      al.previous_value,
      al.new_value,
      al.created_at
    FROM public.admin_audit_logs AS al
    WHERE (p_date IS NULL OR (al.created_at AT TIME ZONE 'UTC')::DATE = p_date)
      AND (v_actor_q = '' OR lower(al.actor_email) LIKE '%' || v_actor_q || '%')
      AND (v_action = 'all' OR al.action = v_action)
  )
  SELECT
    f.id,
    f.actor_email,
    f.action,
    f.target_type,
    f.target_label,
    f.previous_value,
    f.new_value,
    f.created_at,
    count(*) OVER () AS total_count
  FROM filtered AS f
  ORDER BY f.created_at DESC
  LIMIT v_size
  OFFSET v_offset;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_audit_logs(DATE, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_audit_logs(DATE, TEXT, TEXT, INTEGER, INTEGER) TO authenticated, service_role;
