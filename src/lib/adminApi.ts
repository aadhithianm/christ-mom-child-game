import { normalizeEmail } from './registrationApi';
import { getSupabaseClient, getSupabaseConfig } from './supabaseClient';

export interface AdminOverviewData {
  eventName: string;
  registrationOpen: boolean;
  participantsFrozen: boolean;
  assignmentsGenerated: boolean;
  assignmentsLocked: boolean;
  revealAtUtc: string | null;
  timezone: string;
  revealActivatedAt: string | null;
  eligibleCount: number;
  registeredCount: number;
  verifiedCount: number;
  pendingVerificationCount: number;
  notificationsSent: number;
  notificationsPending: number;
  notificationsFailed: number;
}

export interface AdminStudentRow {
  studentId: string;
  regNo: string;
  fullName: string;
  isEligible: boolean;
  registrationId: string | null;
  email: string | null;
  pendingEmail: string | null;
  isLocked: boolean;
  emailVerified: boolean;
  registeredAt: string | null;
}

export interface AdminNotificationRow {
  id: string;
  studentId: string;
  regNo: string;
  fullName: string;
  notificationType: 'registration_confirmation' | 'reveal_notification';
  recipientEmail: string;
  deliveryState: 'queued' | 'sent' | 'failed';
  attempts: number;
  lastError: string | null;
  createdAt: string;
  sentAt: string | null;
}

export interface AdminAuditLogRow {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetLabel: string | null;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  createdAt: string;
}

export interface PagedResult<T> {
  rows: T[];
  totalCount: number;
}

export async function checkIsCurrentUserAdmin(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) {
    return false;
  }

  const rpcResult = (await client.rpc('is_current_user_admin')) as {
    data: unknown;
    error: unknown;
  };

  return !rpcResult.error && rpcResult.data === true;
}

const DEFAULT_ADMIN_LOGIN_DOMAIN = 'admin.christmaschild.local';

/**
 * Resolves a coordinator username (e.g. "iamsanta") or full email into the
 * configured Supabase Auth email without embedding credentials in client code.
 */
export function resolveAdminLoginEmail(rawIdentifier: string): string {
  const cleaned = rawIdentifier.trim().toLowerCase();
  if (!cleaned) {
    return '';
  }
  if (cleaned.includes('@')) {
    return normalizeEmail(cleaned);
  }
  const configuredDomain = import.meta.env.VITE_ADMIN_LOGIN_DOMAIN?.trim().toLowerCase();
  const domain =
    configuredDomain && configuredDomain.length > 0 ? configuredDomain : DEFAULT_ADMIN_LOGIN_DOMAIN;
  return `${cleaned}@${domain}`;
}

export async function signInAdminWithPassword(
  rawIdentifier: string,
  password: string,
): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, message: 'Authentication service is not configured.' };
  }

  const email = resolveAdminLoginEmail(rawIdentifier);
  if (!email || !password) {
    return { ok: false, message: 'Enter both administrator username or email and password.' };
  }

  const { error } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      ok: false,
      message: 'Invalid administrator credentials or insufficient permissions.',
    };
  }

  const isAdmin = await checkIsCurrentUserAdmin();
  if (!isAdmin) {
    await client.auth.signOut();
    return {
      ok: false,
      message: 'Invalid administrator credentials or insufficient permissions.',
    };
  }

  return { ok: true, message: 'Administrator session verified.' };
}

export async function sendAdminSignInLink(
  rawEmail: string,
): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, message: 'Authentication service is not configured.' };
  }

  const email = normalizeEmail(rawEmail);
  const fallbackBase =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL}`
      : 'http://localhost:5173/';
  const siteUrl = (
    import.meta.env.VITE_SITE_URL && import.meta.env.VITE_SITE_URL.trim() !== ''
      ? import.meta.env.VITE_SITE_URL
      : fallbackBase
  ).replace(/\/$/, '');

  await client.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${siteUrl}/#/auth/callback`,
    },
  });

  // Always return uniform non-enumerating guidance
  return {
    ok: true,
    message: 'If this email belongs to an authorized administrator, a sign-in link has been sent.',
  };
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_get_overview')) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Unable to load admin overview.');
  }

  const row = rpcResult.data[0] as {
    event_name: string;
    registration_open: boolean;
    participants_frozen: boolean;
    assignments_generated: boolean;
    assignments_locked: boolean;
    reveal_at_utc: string | null;
    timezone: string;
    reveal_activated_at: string | null;
    eligible_count: number;
    registered_count: number;
    verified_count: number;
    pending_verification_count: number;
    notifications_sent: number;
    notifications_pending: number;
    notifications_failed: number;
  };

  return {
    eventName: row.event_name,
    registrationOpen: row.registration_open,
    participantsFrozen: row.participants_frozen,
    assignmentsGenerated: row.assignments_generated,
    assignmentsLocked: row.assignments_locked,
    revealAtUtc: row.reveal_at_utc,
    timezone: row.timezone,
    revealActivatedAt: row.reveal_activated_at,
    eligibleCount: row.eligible_count,
    registeredCount: row.registered_count,
    verifiedCount: row.verified_count,
    pendingVerificationCount: row.pending_verification_count,
    notificationsSent: row.notifications_sent,
    notificationsPending: row.notifications_pending,
    notificationsFailed: row.notifications_failed,
  };
}

export async function fetchAdminStudents(params: {
  search: string;
  verificationFilter: 'all' | 'verified' | 'pending' | 'not_registered';
  page: number;
  pageSize: number;
}): Promise<PagedResult<AdminStudentRow>> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_list_students', {
    p_search: params.search,
    p_verification_filter: params.verificationFilter,
    p_page: params.page,
    p_page_size: params.pageSize,
  })) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data)) {
    throw new Error(rpcResult.error?.message ?? 'Unable to load student roster.');
  }

  const rawRows = rpcResult.data as Array<{
    student_id: string;
    reg_no: string;
    full_name: string;
    is_eligible: boolean;
    registration_id: string | null;
    email: string | null;
    pending_email: string | null;
    is_locked: boolean;
    email_verified: boolean;
    registered_at: string | null;
    total_count: number;
  }>;

  return {
    totalCount: rawRows[0] ? rawRows[0].total_count : 0,
    rows: rawRows.map((row) => ({
      studentId: row.student_id,
      regNo: row.reg_no,
      fullName: row.full_name,
      isEligible: row.is_eligible,
      registrationId: row.registration_id,
      email: row.email,
      pendingEmail: row.pending_email,
      isLocked: row.is_locked,
      emailVerified: row.email_verified,
      registeredAt: row.registered_at,
    })),
  };
}

export async function updateStudentEligibility(
  studentId: string,
  isEligible: boolean,
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_set_student_eligibility', {
    p_student_id: studentId,
    p_is_eligible: isEligible,
  })) as { error: { message: string } | null };

  if (rpcResult.error) {
    throw new Error(rpcResult.error.message);
  }
}

export async function requestAdminEmailCorrection(params: {
  studentId: string;
  newEmail: string;
}): Promise<{ pendingEmail: string; regNo: string; verificationDispatched: boolean }> {
  const client = getSupabaseClient();
  const config = getSupabaseConfig();
  if (!client || !config) {
    throw new Error('Supabase client is not configured.');
  }

  const { data: sessionData } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error('Administrator session expired. Please sign in again.');
  }

  const response = await fetch(`${config.url}/functions/v1/admin-email-correction`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: config.anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      studentId: params.studentId,
      newEmail: normalizeEmail(params.newEmail),
    }),
  });

  const payload = (await response.json().catch(() => null)) as {
    status?: string;
    message?: string;
    pendingEmail?: string;
    regNo?: string;
    verificationDispatched?: boolean;
  } | null;

  if (!response.ok || payload?.status !== 'pending_verification' || !payload.pendingEmail) {
    throw new Error(payload?.message ?? 'Unable to queue email correction.');
  }

  return {
    pendingEmail: payload.pendingEmail,
    regNo: payload.regNo ?? '',
    verificationDispatched: Boolean(payload.verificationDispatched),
  };
}

export async function confirmEmailCorrectionToken(token: string): Promise<{
  ok: boolean;
  status: 'verified' | 'expired' | 'invalid';
  message?: string;
  regNo?: string;
}> {
  const config = getSupabaseConfig();
  if (!config) {
    return { ok: false, status: 'invalid', message: 'Backend service is not configured.' };
  }

  const response = await fetch(`${config.url}/functions/v1/confirm-email-change`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
    },
    body: JSON.stringify({ token }),
  });

  const payload = (await response.json().catch(() => null)) as {
    status?: 'verified' | 'expired' | 'invalid';
    message?: string;
    regNo?: string;
  } | null;

  if (response.ok && payload?.status === 'verified') {
    return { ok: true, status: 'verified', regNo: payload.regNo };
  }

  return {
    ok: false,
    status: payload?.status === 'expired' ? 'expired' : 'invalid',
    message: payload?.message,
  };
}

export async function fetchAdminNotifications(params: {
  statusFilter: 'all' | 'sent' | 'queued' | 'failed';
  page: number;
  pageSize: number;
}): Promise<PagedResult<AdminNotificationRow>> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_list_notifications', {
    p_status_filter: params.statusFilter,
    p_page: params.page,
    p_page_size: params.pageSize,
  })) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data)) {
    throw new Error(rpcResult.error?.message ?? 'Unable to load notifications.');
  }

  const rawRows = rpcResult.data as Array<{
    id: string;
    student_id: string;
    reg_no: string;
    full_name: string;
    notification_type: 'registration_confirmation' | 'reveal_notification';
    recipient_email: string;
    delivery_state: 'queued' | 'sent' | 'failed';
    attempts: number;
    last_error: string | null;
    created_at: string;
    sent_at: string | null;
    total_count: number;
  }>;

  return {
    totalCount: rawRows[0] ? rawRows[0].total_count : 0,
    rows: rawRows.map((row) => ({
      id: row.id,
      studentId: row.student_id,
      regNo: row.reg_no,
      fullName: row.full_name,
      notificationType: row.notification_type,
      recipientEmail: row.recipient_email,
      deliveryState: row.delivery_state,
      attempts: row.attempts,
      lastError: row.last_error,
      createdAt: row.created_at,
      sentAt: row.sent_at,
    })),
  };
}

export async function fetchAdminAuditLogs(params: {
  date: string;
  actorQuery: string;
  actionFilter: string;
  page: number;
  pageSize: number;
}): Promise<PagedResult<AdminAuditLogRow>> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_list_audit_logs', {
    p_date: params.date.trim() === '' ? null : params.date.trim(),
    p_actor_query: params.actorQuery,
    p_action_filter: params.actionFilter,
    p_page: params.page,
    p_page_size: params.pageSize,
  })) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data)) {
    throw new Error(rpcResult.error?.message ?? 'Unable to load audit logs.');
  }

  const rawRows = rpcResult.data as Array<{
    id: string;
    actor_email: string;
    action: string;
    target_type: string;
    target_label: string | null;
    previous_value: Record<string, unknown> | null;
    new_value: Record<string, unknown> | null;
    created_at: string;
    total_count: number;
  }>;

  return {
    totalCount: rawRows[0] ? rawRows[0].total_count : 0,
    rows: rawRows.map((row) => ({
      id: row.id,
      actorEmail: row.actor_email,
      action: row.action,
      targetType: row.target_type,
      targetLabel: row.target_label,
      previousValue: row.previous_value,
      newValue: row.new_value,
      createdAt: row.created_at,
    })),
  };
}

export interface AdminAssignmentStatus {
  participantsFrozen: boolean;
  participantsFrozenAt: string | null;
  eligibleVerifiedCount: number;
  minimumRequired: number;
  assignmentsGenerated: boolean;
  assignmentsGeneratedAt: string | null;
  assignmentsValidated: boolean;
  assignmentsValidatedAt: string | null;
  assignmentsLocked: boolean;
  assignmentsLockedAt: string | null;
  assignmentCount: number;
  revealActivatedAt: string | null;
}

export async function fetchAdminAssignmentStatus(): Promise<AdminAssignmentStatus> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_get_assignment_status')) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Unable to load assignment lifecycle status.');
  }

  const row = rpcResult.data[0] as {
    participants_frozen: boolean;
    participants_frozen_at: string | null;
    eligible_verified_count: number;
    minimum_required: number;
    assignments_generated: boolean;
    assignments_generated_at: string | null;
    assignments_validated: boolean;
    assignments_validated_at: string | null;
    assignments_locked: boolean;
    assignments_locked_at: string | null;
    assignment_count: number;
    reveal_activated_at: string | null;
  };

  return {
    participantsFrozen: row.participants_frozen,
    participantsFrozenAt: row.participants_frozen_at,
    eligibleVerifiedCount: row.eligible_verified_count,
    minimumRequired: row.minimum_required,
    assignmentsGenerated: row.assignments_generated,
    assignmentsGeneratedAt: row.assignments_generated_at,
    assignmentsValidated: row.assignments_validated,
    assignmentsValidatedAt: row.assignments_validated_at,
    assignmentsLocked: row.assignments_locked,
    assignmentsLockedAt: row.assignments_locked_at,
    assignmentCount: row.assignment_count,
    revealActivatedAt: row.reveal_activated_at,
  };
}

export async function freezeAdminParticipants(): Promise<{ eligibleVerifiedCount: number }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_freeze_participants')) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Unable to freeze participant list.');
  }

  const row = rpcResult.data[0] as { eligible_verified_count: number };
  return { eligibleVerifiedCount: row.eligible_verified_count };
}

export async function generateAdminAssignments(): Promise<{ assignmentCount: number }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_generate_assignments')) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Unable to generate circular draw.');
  }

  const row = rpcResult.data[0] as { assignment_count: number };
  return { assignmentCount: row.assignment_count };
}

export async function validateAdminAssignments(): Promise<{ assignmentCount: number }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_validate_assignments')) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Assignment cycle validation failed.');
  }

  const row = rpcResult.data[0] as { assignment_count: number };
  return { assignmentCount: row.assignment_count };
}

export async function lockAdminAssignments(): Promise<{ assignmentCount: number }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_lock_assignments')) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Unable to lock assignments.');
  }

  const row = rpcResult.data[0] as { assignment_count: number };
  return { assignmentCount: row.assignment_count };
}

export async function resolvePostLockWithdrawal(
  studentId: string,
  reason: string,
): Promise<{ remainingCount: number }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_resolve_post_lock_withdrawal', {
    p_student_id: studentId,
    p_reason: reason.trim(),
  })) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Unable to resolve withdrawal.');
  }

  const row = rpcResult.data[0] as { remaining_count: number };
  return { remainingCount: row.remaining_count };
}

export interface AdminRevealStatus {
  eventName: string;
  assignmentsLocked: boolean;
  revealAtUtc: string | null;
  timezone: string;
  revealAutoEnabled: boolean;
  revealActivatedAt: string | null;
}

export function localDateTimeInTimezoneToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZone: string,
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return null;
  }

  const guessMs = Date.parse(`${dateStr}T${timeStr}:00.000Z`);
  if (Number.isNaN(guessMs)) {
    return null;
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

    const getOffsetMs = (utcMs: number): number => {
      const parts = formatter.formatToParts(new Date(utcMs));
      const map = new Map<string, string>();
      for (const p of parts) {
        map.set(p.type, p.value);
      }
      const yr = map.get('year') ?? '1970';
      const mo = map.get('month') ?? '01';
      const da = map.get('day') ?? '01';
      const hrRaw = map.get('hour') ?? '00';
      const hr = hrRaw === '24' ? '00' : hrRaw;
      const mi = map.get('minute') ?? '00';
      const se = map.get('second') ?? '00';
      const zonedAsUtc = Date.parse(`${yr}-${mo}-${da}T${hr}:${mi}:${se}.000Z`);
      return zonedAsUtc - utcMs;
    };

    const firstPass = guessMs - getOffsetMs(guessMs);
    const secondPass = guessMs - getOffsetMs(firstPass);
    return new Date(secondPass).toISOString();
  } catch {
    return null;
  }
}

export async function fetchAdminRevealStatus(): Promise<AdminRevealStatus> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_get_reveal_status')) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Unable to load reveal settings.');
  }

  const row = rpcResult.data[0] as {
    event_name: string;
    assignments_locked: boolean;
    reveal_at_utc: string | null;
    timezone: string;
    reveal_auto_enabled: boolean;
    reveal_activated_at: string | null;
  };

  return {
    eventName: row.event_name,
    assignmentsLocked: row.assignments_locked,
    revealAtUtc: row.reveal_at_utc,
    timezone: row.timezone,
    revealAutoEnabled: row.reveal_auto_enabled,
    revealActivatedAt: row.reveal_activated_at,
  };
}

export async function scheduleAdminReveal(params: {
  revealAtUtc: string;
  timezone: string;
  autoEnabled: boolean;
}): Promise<{ revealAtUtc: string; timezone: string; revealAutoEnabled: boolean }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_schedule_reveal', {
    p_reveal_at_utc: params.revealAtUtc,
    p_timezone: params.timezone,
    p_auto_enabled: params.autoEnabled,
  })) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Unable to save reveal schedule.');
  }

  const row = rpcResult.data[0] as {
    reveal_at_utc: string;
    timezone: string;
    reveal_auto_enabled: boolean;
  };

  return {
    revealAtUtc: row.reveal_at_utc,
    timezone: row.timezone,
    revealAutoEnabled: row.reveal_auto_enabled,
  };
}

export async function activateAdminRevealNow(): Promise<{
  alreadyActive: boolean;
  revealActivatedAt: string;
  queuedCount: number;
  delivery: { attempted: number; sent: number; failed: number };
}> {
  const client = getSupabaseClient();
  const config = getSupabaseConfig();
  if (!client || !config) {
    throw new Error('Supabase client is not configured.');
  }

  const { data: sessionData } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error('Administrator session expired. Please sign in again.');
  }

  const response = await fetch(`${config.url}/functions/v1/activate-reveal`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: config.anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ mode: 'manual' }),
  });

  const payload = (await response.json().catch(() => null)) as {
    status?: string;
    message?: string;
    alreadyActive?: boolean;
    revealActivatedAt?: string;
    queuedCount?: number;
    delivery?: { attempted: number; sent: number; failed: number };
  } | null;

  if (!response.ok || payload?.status !== 'activated' || !payload.revealActivatedAt) {
    throw new Error(payload?.message ?? 'Unable to activate reveal.');
  }

  return {
    alreadyActive: Boolean(payload.alreadyActive),
    revealActivatedAt: payload.revealActivatedAt,
    queuedCount: payload.queuedCount ?? 0,
    delivery: payload.delivery ?? { attempted: 0, sent: 0, failed: 0 },
  };
}

export async function retryAdminFailedNotifications(notificationId?: string): Promise<{
  requeuedCount: number;
  delivery: { attempted: number; sent: number; failed: number };
}> {
  const client = getSupabaseClient();
  const config = getSupabaseConfig();
  if (!client || !config) {
    throw new Error('Supabase client is not configured.');
  }

  const rpcResult = (await client.rpc('admin_retry_failed_notifications', {
    p_notification_id: notificationId ?? null,
  })) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    throw new Error(rpcResult.error?.message ?? 'Unable to requeue failed notifications.');
  }

  const row = rpcResult.data[0] as { requeued_count: number };

  const { data: sessionData } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error('Administrator session expired. Please sign in again.');
  }

  const response = await fetch(`${config.url}/functions/v1/dispatch-notifications`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: config.anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({}),
  });

  const payload = (await response.json().catch(() => null)) as {
    attempted?: number;
    sent?: number;
    failed?: number;
    message?: string;
  } | null;

  if (!response.ok) {
    throw new Error(payload?.message ?? 'Notification retry dispatch failed.');
  }

  return {
    requeuedCount: row.requeued_count,
    delivery: {
      attempted: payload?.attempted ?? 0,
      sent: payload?.sent ?? 0,
      failed: payload?.failed ?? 0,
    },
  };
}
