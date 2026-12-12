-- Phase 05 — Authenticated Student Profile RPC
-- Derives caller strictly from auth.uid(); never accepts student_id or reg_no parameters.
-- Exposes zero assignment, child, or Mom information.

CREATE OR REPLACE FUNCTION public.get_my_student_profile()
RETURNS TABLE (
  student_id UUID,
  reg_no TEXT,
  full_name TEXT,
  email TEXT,
  is_locked BOOLEAN,
  email_verified BOOLEAN,
  email_verified_at TIMESTAMPTZ,
  registered_at TIMESTAMPTZ,
  event_name TEXT,
  registration_open BOOLEAN,
  participants_frozen BOOLEAN,
  assignments_locked BOOLEAN,
  reveal_at_utc TIMESTAMPTZ,
  timezone TEXT,
  reveal_activated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_auth_confirmed_at TIMESTAMPTZ;
  v_auth_email TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  SELECT u.email_confirmed_at, u.email
  INTO v_auth_confirmed_at, v_auth_email
  FROM auth.users AS u
  WHERE u.id = v_uid
  LIMIT 1;

  -- Sync verification timestamp if auth.users is confirmed for the registered email
  IF v_auth_confirmed_at IS NOT NULL THEN
    UPDATE public.registrations AS r
    SET
      email_verified_at = COALESCE(r.email_verified_at, v_auth_confirmed_at),
      updated_at = now()
    WHERE r.user_id = v_uid
      AND r.email_verified_at IS NULL
      AND lower(trim(r.email)) = lower(trim(COALESCE(v_auth_email, '')));
  END IF;

  RETURN QUERY
  SELECT
    s.id AS student_id,
    s.reg_no,
    s.full_name,
    r.email,
    r.is_locked,
    (r.email_verified_at IS NOT NULL) AS email_verified,
    r.email_verified_at,
    r.registered_at,
    es.event_name,
    es.registration_open,
    es.participants_frozen,
    es.assignments_locked,
    es.reveal_at_utc,
    es.timezone,
    es.reveal_activated_at
  FROM public.registrations AS r
  INNER JOIN public.students AS s ON s.id = r.student_id
  CROSS JOIN LATERAL (
    SELECT *
    FROM public.event_settings
    WHERE singleton = true
    LIMIT 1
  ) AS es
  WHERE r.user_id = v_uid
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_student_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_student_profile() TO authenticated, service_role;
