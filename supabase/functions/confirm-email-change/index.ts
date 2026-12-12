import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { processConfirmEmailChange, type ConfirmEmailChangeDeps } from '../_shared/adminCore.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = buildCorsHeaders(req.headers.get('origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ status: 'invalid', message: 'Method not allowed.' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ status: 'invalid', message: 'Verification service is not configured.' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  let body: { token?: unknown };
  try {
    body = (await req.json()) as { token?: unknown };
  } catch {
    return new Response(JSON.stringify({ status: 'invalid', message: 'Invalid JSON payload.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const deps: ConfirmEmailChangeDeps = {
    async finalizeEmailCorrection(tokenHash) {
      const { data, error } = await adminClient.rpc('finalize_email_correction', {
        p_token_hash: tokenHash,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        return {
          ok: false,
          studentId: null,
          userId: null,
          regNo: null,
          newEmail: null,
          errorCode: 'RPC_ERROR',
        };
      }

      const row = data[0] as {
        ok: boolean;
        student_id: string | null;
        user_id: string | null;
        reg_no: string | null;
        new_email: string | null;
        error_code: string | null;
      };

      return {
        ok: row.ok,
        studentId: row.student_id,
        userId: row.user_id,
        regNo: row.reg_no,
        newEmail: row.new_email,
        errorCode: row.error_code,
      };
    },

    async updateAuthUserEmail(userId, newEmail) {
      const { error } = await adminClient.auth.admin.updateUserById(userId, {
        email: newEmail,
        email_confirm: true,
      });
      if (error) {
        throw new Error(error.message);
      }
    },
  };

  const result = await processConfirmEmailChange(
    deps,
    typeof body.token === 'string' ? body.token : '',
  );

  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
