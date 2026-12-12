import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { buildCorsHeaders, getClientIp } from '../_shared/cors.ts';
import {
  GENERIC_REGISTRATION_ERROR,
  processRegistrationClaim,
  type RegistrationDependencies,
} from '../_shared/registrationCore.ts';

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = buildCorsHeaders(req.headers.get('origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ status: 'rejected', message: GENERIC_REGISTRATION_ERROR }),
      {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const siteUrl = Deno.env.get('SITE_URL') ?? 'http://localhost:5173';

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return new Response(
      JSON.stringify({ status: 'rejected', message: 'Registration service is not configured.' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  let payload: { regNo?: unknown; email?: unknown };
  try {
    payload = (await req.json()) as { regNo?: unknown; email?: unknown };
  } catch {
    return new Response(
      JSON.stringify({ status: 'rejected', message: GENERIC_REGISTRATION_ERROR }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  const regNo = typeof payload.regNo === 'string' ? payload.regNo : '';
  const email = typeof payload.email === 'string' ? payload.email : '';

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const redirectUrl = `${siteUrl.replace(/\/$/, '')}/#/auth/callback`;

  const deps: RegistrationDependencies = {
    async checkRateLimit(keyHash, maxAttempts, windowSeconds, cooldownSeconds) {
      const { data, error } = await adminClient.rpc('check_and_consume_rate_limit', {
        p_key_hash: keyHash,
        p_max_attempts: maxAttempts,
        p_window_seconds: windowSeconds,
        p_cooldown_seconds: cooldownSeconds,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        return { allowed: false, retryAfterSeconds: 60 };
      }

      const row = data[0] as { allowed: boolean; retry_after_seconds: number };
      return {
        allowed: Boolean(row.allowed),
        retryAfterSeconds: Number(row.retry_after_seconds ?? 60),
      };
    },

    async precheckClaim(normRegNo, normEmail) {
      const { data, error } = await adminClient.rpc('precheck_registration_claim', {
        p_reg_no: normRegNo,
        p_email: normEmail,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        return { claimable: false, studentId: null, fullName: null, regNo: null };
      }

      const row = data[0] as {
        claimable: boolean;
        student_id: string | null;
        full_name: string | null;
        reg_no: string | null;
      };

      return {
        claimable: Boolean(row.claimable),
        studentId: row.student_id,
        fullName: row.full_name,
        regNo: row.reg_no,
      };
    },

    async createAuthUser(normEmail, fullName, normRegNo) {
      const { data, error } = await adminClient.auth.admin.createUser({
        email: normEmail,
        email_confirm: false,
        user_metadata: {
          full_name: fullName,
          reg_no: normRegNo,
        },
      });

      if (error || !data.user) {
        throw new Error('Unable to create authentication identity.');
      }

      return { userId: data.user.id, createdNew: true };
    },

    async deleteAuthUser(userId) {
      await adminClient.auth.admin.deleteUser(userId);
    },

    async claimRegistration(normRegNo, normEmail, userId) {
      const { data, error } = await adminClient.rpc('claim_student_registration', {
        p_reg_no: normRegNo,
        p_email: normEmail,
        p_user_id: userId,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        return {
          ok: false,
          studentId: null,
          studentName: null,
          regNo: null,
          notificationId: null,
          errorCode: 'RPC_ERROR',
        };
      }

      const row = data[0] as {
        ok: boolean;
        student_id: string | null;
        student_name: string | null;
        reg_no: string | null;
        notification_id: string | null;
        error_code: string | null;
      };

      return {
        ok: Boolean(row.ok),
        studentId: row.student_id,
        studentName: row.student_name,
        regNo: row.reg_no,
        notificationId: row.notification_id,
        errorCode: row.error_code,
      };
    },

    async sendMagicLinkEmail(normEmail, fullName, normRegNo) {
      const { error } = await authClient.auth.signInWithOtp({
        email: normEmail,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: redirectUrl,
          data: {
            full_name: fullName,
            reg_no: normRegNo,
          },
        },
      });

      if (error) {
        return { sent: false, errorMessage: error.message };
      }

      return { sent: true, providerMessageId: 'supabase-auth-otp' };
    },

    async recordNotificationAttempt(notificationId, sent, providerMessageId, errorMessage) {
      await adminClient
        .from('notification_logs')
        .update({
          delivery_state: sent ? 'sent' : 'failed',
          provider_message_id: providerMessageId ?? null,
          last_error: sent ? null : (errorMessage ?? 'Delivery failed'),
          attempts: 1,
          sent_at: sent ? new Date().toISOString() : null,
        })
        .eq('id', notificationId);
    },
  };

  const result = await processRegistrationClaim(deps, {
    regNo,
    email,
    clientIp: getClientIp(req),
  });

  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
