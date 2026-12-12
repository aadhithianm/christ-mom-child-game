import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  processAdminEmailCorrectionRequest,
  type AdminEmailCorrectionDeps,
} from '../_shared/adminCore.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = buildCorsHeaders(req.headers.get('origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ status: 'error', message: 'Method not allowed.' }), {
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
      JSON.stringify({ status: 'error', message: 'Admin service is not configured.' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  let body: { studentId?: unknown; newEmail?: unknown };
  try {
    body = (await req.json()) as { studentId?: unknown; newEmail?: unknown };
  } catch {
    return new Response(JSON.stringify({ status: 'error', message: 'Invalid JSON payload.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const deps: AdminEmailCorrectionDeps = {
    siteUrl,
    async verifyAdminCaller(authorizationHeader) {
      if (!authorizationHeader?.startsWith('Bearer ')) {
        return null;
      }
      const token = authorizationHeader.slice('Bearer '.length).trim();
      const { data: userData, error: userError } = await adminClient.auth.getUser(token);
      if (userError || !userData.user) {
        return null;
      }

      const { data: roleRow } = await adminClient
        .from('admin_roles')
        .select('user_id')
        .eq('user_id', userData.user.id)
        .maybeSingle();

      if (!roleRow) {
        return null;
      }

      return {
        userId: userData.user.id,
        email: userData.user.email ?? 'admin',
      };
    },

    async requestEmailCorrection(params) {
      const { data, error } = await adminClient.rpc('admin_request_email_correction', {
        p_student_id: params.studentId,
        p_new_email: params.newEmail,
        p_token_hash: params.tokenHash,
        p_expires_at: params.expiresAtIso,
        p_actor_user_id: params.actorUserId,
        p_actor_email: params.actorEmail,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        throw new Error(error?.message ?? 'Email correction failed.');
      }

      const row = data[0] as {
        request_id: string;
        registration_id: string;
        student_id: string;
        reg_no: string;
        full_name: string;
        old_email: string;
        pending_email: string;
      };

      return {
        requestId: row.request_id,
        registrationId: row.registration_id,
        studentId: row.student_id,
        regNo: row.reg_no,
        fullName: row.full_name,
        oldEmail: row.old_email,
        pendingEmail: row.pending_email,
      };
    },

    async sendEmailVerificationLink({ newEmail, fullName, regNo, verificationUrl }) {
      const webhookUrl = Deno.env.get('EMAIL_SEND_HOOK_URL');
      if (webhookUrl) {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: newEmail,
            subject: 'Verify your updated Christmas Child email address',
            fullName,
            regNo,
            verificationUrl,
          }),
        });
        return { sent: res.ok };
      }

      // Fallback: trigger Supabase Auth magic link verification for existing user if SMTP is built-in
      const authClient = createClient(supabaseUrl, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error } = await authClient.auth.signInWithOtp({
        email: newEmail,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: verificationUrl,
        },
      });
      return { sent: !error, errorMessage: error?.message };
    },
  };

  const result = await processAdminEmailCorrectionRequest(deps, {
    authorizationHeader: req.headers.get('authorization'),
    studentId: typeof body.studentId === 'string' ? body.studentId : '',
    newEmail: typeof body.newEmail === 'string' ? body.newEmail : '',
  });

  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
