-- Phase 04 — Student Registration Schema, RLS, Grants, and Atomic RPCs
-- Security rules:
-- 1. RLS enabled on all exposed tables + explicit REVOKE/GRANTs.
-- 2. Students cannot enumerate seed records or edit locked registration details.
-- 3. Concurrent claims are serialized via FOR UPDATE + database unique constraints.
-- 4. No reminder notification type is permitted at the database level.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Event configuration (single authoritative row)
CREATE TABLE IF NOT EXISTS public.event_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton BOOLEAN NOT NULL DEFAULT true UNIQUE CHECK (singleton = true),
  event_name TEXT NOT NULL,
  registration_open BOOLEAN NOT NULL DEFAULT true,
  participants_frozen BOOLEAN NOT NULL DEFAULT false,
  assignments_generated BOOLEAN NOT NULL DEFAULT false,
  assignments_locked BOOLEAN NOT NULL DEFAULT false,
  reveal_at_utc TIMESTAMPTZ NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  reveal_activated_at TIMESTAMPTZ NULL,
  reveal_activated_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.event_settings (event_name, registration_open, timezone)
VALUES ('Christmas Child 2026', true, 'Asia/Kolkata')
ON CONFLICT (singleton) DO NOTHING;

-- 2. Preloaded student seed list (server-only access)
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reg_no TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  is_eligible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS students_reg_no_upper_uidx
  ON public.students (upper(trim(reg_no)));

-- 3. Student registrations (locked after creation)
CREATE TABLE IF NOT EXISTS public.registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL UNIQUE REFERENCES public.students(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  email TEXT NOT NULL,
  pending_email TEXT NULL,
  is_locked BOOLEAN NOT NULL DEFAULT true,
  email_verified_at TIMESTAMPTZ NULL,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS registrations_email_lower_uidx
  ON public.registrations (lower(trim(email)));

-- 4. Atomic rate limiting & cooldown store (service_role only)
CREATE TABLE IF NOT EXISTS public.registration_rate_limits (
  key_hash TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  attempt_count INTEGER NOT NULL DEFAULT 1,
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  cooldown_until TIMESTAMPTZ NULL
);

-- 5. Notification outbox / audit log (service_role only; reminder type forbidden)
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.event_settings(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  notification_type TEXT NOT NULL CHECK (
    notification_type IN ('registration_confirmation', 'reveal_notification')
  ),
  recipient_email TEXT NOT NULL,
  delivery_state TEXT NOT NULL DEFAULT 'queued' CHECK (
    delivery_state IN ('queued', 'sent', 'failed')
  ),
  provider_message_id TEXT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ NULL,
  UNIQUE (event_id, student_id, notification_type)
);

-- Enable Row-Level Security on every table
ALTER TABLE public.event_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- Explicit REVOKEs (never rely on RLS alone)
REVOKE ALL ON TABLE public.event_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.students FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.registrations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.registration_rate_limits FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.notification_logs FROM PUBLIC, anon, authenticated;

-- Authenticated students may read ONLY their own registration row; never insert/update/delete
GRANT SELECT ON TABLE public.registrations TO authenticated;

DROP POLICY IF EXISTS registrations_select_own ON public.registrations;
CREATE POLICY registrations_select_own
  ON public.registrations
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Public non-PII event status RPC
CREATE OR REPLACE FUNCTION public.get_public_event_status()
RETURNS TABLE (
  event_name TEXT,
  registration_open BOOLEAN,
  participants_frozen BOOLEAN,
  assignments_locked BOOLEAN,
  reveal_at_utc TIMESTAMPTZ,
  timezone TEXT,
  reveal_activated_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    es.event_name,
    es.registration_open,
    es.participants_frozen,
    es.assignments_locked,
    es.reveal_at_utc,
    es.timezone,
    es.reveal_activated_at
  FROM public.event_settings AS es
  WHERE es.singleton = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_event_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_event_status() TO anon, authenticated, service_role;

-- Atomic rate limit & cooldown check (service_role only)
CREATE OR REPLACE FUNCTION public.check_and_consume_rate_limit(
  p_key_hash TEXT,
  p_max_attempts INTEGER,
  p_window_seconds INTEGER,
  p_cooldown_seconds INTEGER DEFAULT 0
)
RETURNS TABLE (
  allowed BOOLEAN,
  retry_after_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_row public.registration_rate_limits%ROWTYPE;
  v_retry INTEGER := 0;
BEGIN
  IF p_key_hash IS NULL OR length(trim(p_key_hash)) = 0 THEN
    RETURN QUERY SELECT false, GREATEST(p_cooldown_seconds, 60);
    RETURN;
  END IF;

  INSERT INTO public.registration_rate_limits (
    key_hash,
    window_started_at,
    attempt_count,
    last_attempt_at,
    cooldown_until
  )
  VALUES (
    p_key_hash,
    v_now,
    1,
    v_now,
    CASE
      WHEN p_cooldown_seconds > 0 THEN v_now + make_interval(secs => p_cooldown_seconds)
      ELSE NULL
    END
  )
  ON CONFLICT (key_hash) DO NOTHING;

  SELECT *
  INTO v_row
  FROM public.registration_rate_limits
  WHERE key_hash = p_key_hash
  FOR UPDATE;

  -- If this row was just inserted in this transaction, attempt_count = 1 and last_attempt_at = v_now
  IF v_row.last_attempt_at = v_now AND v_row.attempt_count = 1 THEN
    RETURN QUERY SELECT true, 0;
    RETURN;
  END IF;

  IF v_row.cooldown_until IS NOT NULL AND v_row.cooldown_until > v_now THEN
    v_retry := GREATEST(1, ceil(extract(epoch FROM (v_row.cooldown_until - v_now)))::INTEGER);
    RETURN QUERY SELECT false, v_retry;
    RETURN;
  END IF;

  IF v_row.window_started_at + make_interval(secs => p_window_seconds) <= v_now THEN
    UPDATE public.registration_rate_limits
    SET
      window_started_at = v_now,
      attempt_count = 1,
      last_attempt_at = v_now,
      cooldown_until = CASE
        WHEN p_cooldown_seconds > 0 THEN v_now + make_interval(secs => p_cooldown_seconds)
        ELSE NULL
      END
    WHERE key_hash = p_key_hash;

    RETURN QUERY SELECT true, 0;
    RETURN;
  END IF;

  IF v_row.attempt_count >= p_max_attempts THEN
    v_retry := GREATEST(
      1,
      ceil(extract(epoch FROM ((v_row.window_started_at + make_interval(secs => p_window_seconds)) - v_now)))::INTEGER
    );
    RETURN QUERY SELECT false, v_retry;
    RETURN;
  END IF;

  UPDATE public.registration_rate_limits
  SET
    attempt_count = v_row.attempt_count + 1,
    last_attempt_at = v_now,
    cooldown_until = CASE
      WHEN p_cooldown_seconds > 0 THEN v_now + make_interval(secs => p_cooldown_seconds)
      ELSE v_row.cooldown_until
    END
  WHERE key_hash = p_key_hash;

  RETURN QUERY SELECT true, 0;
END;
$$;

REVOKE ALL ON FUNCTION public.check_and_consume_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_consume_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) TO service_role;

-- Pre-check eligibility and availability without creating an auth user prematurely (service_role only)
CREATE OR REPLACE FUNCTION public.precheck_registration_claim(
  p_reg_no TEXT,
  p_email TEXT
)
RETURNS TABLE (
  claimable BOOLEAN,
  student_id UUID,
  full_name TEXT,
  reg_no TEXT,
  event_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_norm_reg TEXT := upper(trim(COALESCE(p_reg_no, '')));
  v_norm_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_event public.event_settings%ROWTYPE;
  v_student public.students%ROWTYPE;
BEGIN
  IF v_norm_reg = '' OR v_norm_email = '' THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID;
    RETURN;
  END IF;

  SELECT *
  INTO v_event
  FROM public.event_settings
  WHERE singleton = true
  LIMIT 1;

  IF NOT FOUND OR NOT v_event.registration_open OR v_event.participants_frozen THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID;
    RETURN;
  END IF;

  SELECT *
  INTO v_student
  FROM public.students AS s
  WHERE upper(trim(s.reg_no)) = v_norm_reg
  LIMIT 1;

  IF NOT FOUND OR NOT v_student.is_eligible THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID;
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.registrations AS r
    WHERE r.student_id = v_student.id OR lower(trim(r.email)) = v_norm_email
  ) THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID;
    RETURN;
  END IF;

  RETURN QUERY SELECT true, v_student.id, v_student.full_name, v_student.reg_no, v_event.id;
END;
$$;

REVOKE ALL ON FUNCTION public.precheck_registration_claim(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.precheck_registration_claim(TEXT, TEXT) TO service_role;

-- Atomic, race-safe student registration claim + confirmation outbox enqueue (service_role only)
CREATE OR REPLACE FUNCTION public.claim_student_registration(
  p_reg_no TEXT,
  p_email TEXT,
  p_user_id UUID
)
RETURNS TABLE (
  ok BOOLEAN,
  student_id UUID,
  student_name TEXT,
  reg_no TEXT,
  notification_id UUID,
  error_code TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_norm_reg TEXT := upper(trim(COALESCE(p_reg_no, '')));
  v_norm_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_event public.event_settings%ROWTYPE;
  v_student public.students%ROWTYPE;
  v_notification_id UUID;
BEGIN
  IF v_norm_reg = '' OR v_norm_email = '' OR p_user_id IS NULL THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID, 'INVALID_INPUT';
    RETURN;
  END IF;

  SELECT *
  INTO v_event
  FROM public.event_settings
  WHERE singleton = true
  FOR SHARE;

  IF NOT FOUND OR NOT v_event.registration_open OR v_event.participants_frozen THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID, 'REGISTRATION_CLOSED';
    RETURN;
  END IF;

  -- Lock the student seed row to serialize concurrent claims for the same registration number
  SELECT *
  INTO v_student
  FROM public.students AS s
  WHERE upper(trim(s.reg_no)) = v_norm_reg
  FOR UPDATE;

  IF NOT FOUND OR NOT v_student.is_eligible THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID, 'NOT_ELIGIBLE';
    RETURN;
  END IF;

  BEGIN
    INSERT INTO public.registrations (
      student_id,
      user_id,
      email,
      is_locked,
      registered_at,
      updated_at
    )
    VALUES (
      v_student.id,
      p_user_id,
      v_norm_email,
      true,
      now(),
      now()
    );
  EXCEPTION
    WHEN unique_violation THEN
      RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID, 'ALREADY_CLAIMED';
      RETURN;
  END;

  INSERT INTO public.notification_logs (
    event_id,
    student_id,
    notification_type,
    recipient_email,
    delivery_state,
    attempts
  )
  VALUES (
    v_event.id,
    v_student.id,
    'registration_confirmation',
    v_norm_email,
    'queued',
    0
  )
  ON CONFLICT (event_id, student_id, notification_type) DO UPDATE
    SET recipient_email = EXCLUDED.recipient_email
  RETURNING id INTO v_notification_id;

  RETURN QUERY SELECT true, v_student.id, v_student.full_name, v_student.reg_no, v_notification_id, NULL::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_student_registration(TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_student_registration(TEXT, TEXT, UUID) TO service_role;

-- Keep registrations.email_verified_at synced when Supabase Auth confirms the user's email
CREATE OR REPLACE FUNCTION public.sync_registration_email_verified()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND (
    OLD.email_confirmed_at IS NULL OR NEW.email_confirmed_at IS DISTINCT FROM OLD.email_confirmed_at
  ) THEN
    UPDATE public.registrations
    SET
      email_verified_at = COALESCE(email_verified_at, NEW.email_confirmed_at),
      updated_at = now()
    WHERE user_id = NEW.id
      AND lower(trim(email)) = lower(trim(COALESCE(NEW.email, '')));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_registration_email_verified ON auth.users;
CREATE TRIGGER trg_sync_registration_email_verified
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_registration_email_verified();
