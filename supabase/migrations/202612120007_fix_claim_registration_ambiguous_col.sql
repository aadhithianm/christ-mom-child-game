-- Fix ambiguous "student_id" column reference inside claim_student_registration
-- caused by RETURNS TABLE(student_id UUID, ...) colliding with ON CONFLICT (event_id, student_id, notification_type).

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
#variable_conflict use_column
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
