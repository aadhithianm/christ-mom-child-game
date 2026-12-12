import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { buildCorsHeaders, getClientIp } from '../_shared/cors.ts';
import {
  GENERIC_RATE_LIMIT_ERROR,
  GENERIC_RESEND_MESSAGE,
  RESEND_COOLDOWN_SECONDS,
  normalizeEmail,
  sha256Hex,
} from '../_shared/registrationCore.ts';

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = buildCorsHeaders(req.headers.get('origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ status: 'rejected', message: 'Method not allowed.' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const siteUrl = Deno.env.get('SITE_URL') ?? 'http://localhost:5173';

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return new Response(
      JSON.stringify({ status: 'rejected', message: 'Resend service is not configured.' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  let payload: { email?: unknown };
  try {
    payload = (await req.json()) as { email?: unknown };
  } catch {
    return new Response(
      JSON.stringify({
        status: 'accepted',
        message: GENERIC_RESEND_MESSAGE,
        resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  const email = typeof payload.email === 'string' ? normalizeEmail(payload.email) : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return new Response(
      JSON.stringify({
        status: 'accepted',
        message: GENERIC_RESEND_MESSAGE,
        resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const ipHash = await sha256Hex(`resend:ip:${getClientIp(req)}`);
  const { data: ipLimit } = await adminClient.rpc('check_and_consume_rate_limit', {
    p_key_hash: ipHash,
    p_max_attempts: 15,
    p_window_seconds: 600,
    p_cooldown_seconds: 0,
  });

  if (Array.isArray(ipLimit) && ipLimit[0] && !ipLimit[0].allowed) {
    return new Response(
      JSON.stringify({
        status: 'rate_limited',
        message: GENERIC_RATE_LIMIT_ERROR,
        retryAfterSeconds: Number(ipLimit[0].retry_after_seconds ?? RESEND_COOLDOWN_SECONDS),
      }),
      {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  const emailHash = await sha256Hex(`resend:email:${email}`);
  const { data: emailLimit } = await adminClient.rpc('check_and_consume_rate_limit', {
    p_key_hash: emailHash,
    p_max_attempts: 5,
    p_window_seconds: 900,
    p_cooldown_seconds: RESEND_COOLDOWN_SECONDS,
  });

  if (Array.isArray(emailLimit) && emailLimit[0] && !emailLimit[0].allowed) {
    return new Response(
      JSON.stringify({
        status: 'rate_limited',
        message: GENERIC_RATE_LIMIT_ERROR,
        retryAfterSeconds: Number(emailLimit[0].retry_after_seconds ?? RESEND_COOLDOWN_SECONDS),
      }),
      {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  const { data: registration } = await adminClient
    .from('registrations')
    .select('id, email, students(full_name, reg_no)')
    .eq('email', email)
    .maybeSingle();

  if (registration) {
    const redirectUrl = `${siteUrl.replace(/\/$/, '')}/#/auth/callback`;
    const studentInfo = Array.isArray(registration.students)
      ? registration.students[0]
      : registration.students;

    await authClient.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: redirectUrl,
        data: studentInfo
          ? {
              full_name: studentInfo.full_name,
              reg_no: studentInfo.reg_no,
            }
          : undefined,
      },
    });
  }

  // Uniform response prevents email/account enumeration
  return new Response(
    JSON.stringify({
      status: 'accepted',
      message: GENERIC_RESEND_MESSAGE,
      resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    },
  );
});
