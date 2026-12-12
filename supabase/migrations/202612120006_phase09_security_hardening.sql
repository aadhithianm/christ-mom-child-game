-- Phase 09 — Security Hardening (Function Grants & Literal Search Safety)
-- Ensures trigger functions cannot be invoked unnecessarily and admin search
-- filters treat literal '%' and '_' safely without SQL LIKE wildcard expansion.

REVOKE ALL ON FUNCTION public.sync_registration_email_verified() FROM PUBLIC, anon, authenticated;

-- Use exact substring matching (strpos) instead of unescaped LIKE wildcards in admin_list_students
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
      OR strpos(lower(s.reg_no), v_search) > 0
      OR strpos(lower(s.full_name), v_search) > 0
      OR strpos(lower(COALESCE(r.email, '')), v_search) > 0
      OR strpos(lower(COALESCE(r.pending_email, '')), v_search) > 0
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

-- Use exact substring matching (strpos) instead of unescaped LIKE wildcards in admin_list_audit_logs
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
      AND (v_actor_q = '' OR strpos(lower(al.actor_email), v_actor_q) > 0)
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
