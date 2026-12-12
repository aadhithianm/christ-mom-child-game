import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { buildCorsHeaders } from '../_shared/cors.ts';
import { processRevealTrigger, type RevealOrchestrationDeps } from '../_shared/revealCore.ts';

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
  const schedulerSecret = Deno.env.get('REVEAL_SCHEDULER_SECRET') ?? '';
  const siteUrl = Deno.env.get('SITE_URL') ?? 'http://localhost:5173';

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return new Response(
      JSON.stringify({ status: 'error', message: 'Reveal service is not configured.' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  let body: { mode?: unknown } = {};
  try {
    body = (await req.json()) as { mode?: unknown };
  } catch {
    body = {};
  }

  const mode = body.mode === 'scheduler' ? 'scheduler' : 'manual';

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const cleanBase = siteUrl.replace(/\/$/, '');
  const callbackUrl = `${cleanBase}/#/auth/callback`;
  const revealUrl = `${cleanBase}/#/reveal`;

  const deps: RevealOrchestrationDeps = {
    async verifyAdminCaller(authorizationHeader) {
      if (!authorizationHeader?.startsWith('Bearer ')) {
        return null;
      }
      const token = authorizationHeader.slice('Bearer '.length).trim();
      const { data: userData, error } = await adminClient.auth.getUser(token);
      if (error || !userData.user) {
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

      return { userId: userData.user.id, email: userData.user.email ?? 'admin' };
    },

    verifySchedulerSecret(secretHeader) {
      return Boolean(schedulerSecret && secretHeader && secretHeader === schedulerSecret);
    },

    async getScheduleState() {
      const { data, error } = await adminClient
        .from('event_settings')
        .select('assignments_locked, reveal_auto_enabled, reveal_at_utc, reveal_activated_at')
        .eq('singleton', true)
        .single();

      if (error || !data) {
        throw new Error('Unable to load event schedule.');
      }

      return {
        assignmentsLocked: Boolean(data.assignments_locked),
        revealAutoEnabled: Boolean(data.reveal_auto_enabled),
        revealAtUtc: data.reveal_at_utc as string | null,
        revealActivatedAt: data.reveal_activated_at as string | null,
      };
    },

    async activateRevealCore({ actorUserId, actorEmail, triggerSource }) {
      const { data, error } = await adminClient.rpc('activate_reveal_core', {
        p_actor_user_id: actorUserId,
        p_actor_email: actorEmail,
        p_trigger_source: triggerSource,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        throw new Error(error?.message ?? 'Unable to activate reveal.');
      }

      const row = data[0] as {
        activated: boolean;
        already_active: boolean;
        reveal_activated_at: string;
        queued_count: number;
      };

      return {
        activated: Boolean(row.activated),
        alreadyActive: Boolean(row.already_active),
        revealActivatedAt: row.reveal_activated_at,
        queuedCount: Number(row.queued_count ?? 0),
      };
    },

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

      // Built-in / custom SMTP path via Supabase Auth OTP magic link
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

  const result = await processRevealTrigger(deps, {
    mode,
    authorizationHeader: req.headers.get('authorization'),
    schedulerSecretHeader: req.headers.get('x-scheduler-secret'),
  });

  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
