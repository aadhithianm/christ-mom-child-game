import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { buildCorsHeaders } from '../_shared/cors.ts';
import {
  processNotificationOutboxBatch,
  type RevealOrchestrationDeps,
} from '../_shared/revealCore.ts';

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
      JSON.stringify({ status: 'error', message: 'Notification service is not configured.' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ status: 'error', message: 'Unauthorized.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const token = authHeader.slice('Bearer '.length).trim();
  const { data: userData, error: userError } = await adminClient.auth.getUser(token);
  if (userError || !userData.user) {
    return new Response(JSON.stringify({ status: 'error', message: 'Unauthorized.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { data: roleRow } = await adminClient
    .from('admin_roles')
    .select('user_id')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (!roleRow) {
    return new Response(JSON.stringify({ status: 'error', message: 'Forbidden.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const cleanBase = siteUrl.replace(/\/$/, '');
  const callbackUrl = `${cleanBase}/#/auth/callback`;
  const revealUrl = `${cleanBase}/#/reveal`;

  const batchDeps: Pick<
    RevealOrchestrationDeps,
    | 'listQueuedRevealNotifications'
    | 'buildSecureRevealLink'
    | 'sendRevealNotificationEmail'
    | 'markNotificationAttempt'
  > = {
    async listQueuedRevealNotifications() {
      const { data, error } = await adminClient
        .from('notification_logs')
        .select('id, student_id, recipient_email, attempts, students(full_name)')
        .eq('notification_type', 'reveal_notification')
        .eq('delivery_state', 'queued')
        .limit(200);

      if (error || !Array.isArray(data)) {
        return [];
      }

      return data.map((row) => {
        const stu = Array.isArray(row.students) ? row.students[0] : row.students;
        return {
          id: row.id as string,
          studentId: row.student_id as string,
          studentName: (stu?.full_name as string | undefined) ?? 'Student',
          recipientEmail: row.recipient_email as string,
          attempts: Number(row.attempts ?? 0),
        };
      });
    },

    async buildSecureRevealLink(recipientEmail) {
      const webhookUrl = Deno.env.get('EMAIL_SEND_HOOK_URL');
      if (webhookUrl) {
        const { data } = await adminClient.auth.admin.generateLink({
          type: 'magiclink',
          email: recipientEmail,
          options: { redirectTo: revealUrl },
        });
        return data.properties?.action_link ?? revealUrl;
      }
      return revealUrl;
    },

    async sendRevealNotificationEmail({ recipientEmail, studentName, payload }) {
      const webhookUrl = Deno.env.get('EMAIL_SEND_HOOK_URL');
      if (webhookUrl) {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: recipientEmail,
            subject: payload.subject,
            text: payload.text,
            html: payload.html,
          }),
        });
        return { sent: res.ok, errorMessage: res.ok ? undefined : `Hook status ${res.status}` };
      }

      const { error } = await authClient.auth.signInWithOtp({
        email: recipientEmail,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: callbackUrl,
          data: {
            full_name: studentName,
            notification_type: 'reveal_notification',
            email_subject: payload.subject,
          },
        },
      });
      return {
        sent: !error,
        providerMessageId: error ? undefined : 'supabase-auth-otp',
        errorMessage: error?.message,
      };
    },

    async markNotificationAttempt({
      notificationId,
      sent,
      nextAttempts,
      providerMessageId,
      errorMessage,
    }) {
      await adminClient
        .from('notification_logs')
        .update({
          delivery_state: sent ? 'sent' : 'failed',
          attempts: nextAttempts,
          provider_message_id: providerMessageId ?? null,
          last_error: sent ? null : (errorMessage ?? 'Delivery failed'),
          sent_at: sent ? new Date().toISOString() : null,
        })
        .eq('id', notificationId);
    },
  };

  const summary = await processNotificationOutboxBatch(batchDeps);

  return new Response(JSON.stringify({ status: 'processed', ...summary }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
