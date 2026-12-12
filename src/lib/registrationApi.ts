import { getSupabaseClient, getSupabaseConfig } from './supabaseClient';

export interface RegistrationFieldErrors {
  regNo?: string;
  email?: string;
}

export interface RegistrationConfirmationSession {
  studentName: string;
  regNo: string;
  maskedEmail: string;
  email: string;
  isLocked: true;
  emailDispatched: boolean;
  resendCooldownSeconds: number;
  confirmedAtIso: string;
}

export type SubmitRegistrationResponse =
  | {
      ok: true;
      data: RegistrationConfirmationSession;
    }
  | {
      ok: false;
      kind: 'rejected' | 'rate_limited' | 'unconfigured' | 'network';
      message: string;
      retryAfterSeconds?: number;
    };

export type ResendMagicLinkResponse =
  | {
      ok: true;
      message: string;
      resendCooldownSeconds: number;
    }
  | {
      ok: false;
      kind: 'rate_limited' | 'unconfigured' | 'network';
      message: string;
      retryAfterSeconds?: number;
    };

export interface PublicEventStatus {
  eventName: string;
  registrationOpen: boolean;
  participantsFrozen: boolean;
  assignmentsLocked: boolean;
  revealAtUtc: string | null;
  timezone: string;
  revealActivatedAt: string | null;
}

const SESSION_STORAGE_KEY = 'cc_registration_status_v1';

export function normalizeRegNo(raw: string): string {
  return raw.trim().toUpperCase();
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateRegistrationForm(
  rawRegNo: string,
  rawEmail: string,
): { valid: boolean; regNo: string; email: string; errors: RegistrationFieldErrors } {
  const regNo = normalizeRegNo(rawRegNo);
  const email = normalizeEmail(rawEmail);
  const errors: RegistrationFieldErrors = {};

  if (!regNo) {
    errors.regNo = 'Enter your student registration number.';
  } else if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(regNo)) {
    errors.regNo = 'Use 3 to 32 letters, numbers, hyphens, or underscores.';
  }

  if (!email) {
    errors.email = 'Enter your email address.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    errors.email = 'Enter a valid email address for your verification link.';
  }

  return {
    valid: !errors.regNo && !errors.email,
    regNo,
    email,
    errors,
  };
}

export function maskEmail(rawEmail: string): string {
  const email = normalizeEmail(rawEmail);
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) {
    return '***';
  }
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  if (local.length <= 2) {
    return `${local.charAt(0) || '*'}***@${domain}`;
  }
  return `${local.slice(0, 2)}***@${domain}`;
}

export async function submitStudentRegistration(input: {
  regNo: string;
  email: string;
}): Promise<SubmitRegistrationResponse> {
  const config = getSupabaseConfig();
  if (!config) {
    return {
      ok: false,
      kind: 'unconfigured',
      message:
        'Registration backend is not configured in this environment. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const response = await fetch(`${config.url}/functions/v1/register-student`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
      },
      body: JSON.stringify({
        regNo: normalizeRegNo(input.regNo),
        email: normalizeEmail(input.email),
      }),
    });

    const payload = (await response.json().catch(() => null)) as {
      status?: string;
      message?: string;
      studentName?: string;
      regNo?: string;
      maskedEmail?: string;
      isLocked?: boolean;
      emailDispatched?: boolean;
      resendCooldownSeconds?: number;
      retryAfterSeconds?: number;
    } | null;

    if (response.status === 200 && payload?.status === 'registered' && payload.studentName) {
      const normalizedEmail = normalizeEmail(input.email);
      const confirmation: RegistrationConfirmationSession = {
        studentName: payload.studentName,
        regNo: payload.regNo ?? normalizeRegNo(input.regNo),
        maskedEmail: payload.maskedEmail ?? maskEmail(normalizedEmail),
        email: normalizedEmail,
        isLocked: true,
        emailDispatched: Boolean(payload.emailDispatched),
        resendCooldownSeconds: payload.resendCooldownSeconds ?? 60,
        confirmedAtIso: new Date().toISOString(),
      };
      saveRegistrationConfirmation(confirmation);
      return { ok: true, data: confirmation };
    }

    if (response.status === 429) {
      return {
        ok: false,
        kind: 'rate_limited',
        message: payload?.message ?? 'Too many attempts. Please wait a moment before trying again.',
        retryAfterSeconds: payload?.retryAfterSeconds,
      };
    }

    return {
      ok: false,
      kind: 'rejected',
      message:
        payload?.message ??
        'Unable to complete registration with the details provided. Please check your registration number and email address, or contact the event administrator.',
    };
  } catch {
    return {
      ok: false,
      kind: 'network',
      message: 'Unable to reach the registration service. Please check your connection and retry.',
    };
  }
}

export async function requestMagicLinkResend(rawEmail: string): Promise<ResendMagicLinkResponse> {
  const config = getSupabaseConfig();
  if (!config) {
    return {
      ok: false,
      kind: 'unconfigured',
      message:
        'Verification resend service is not configured in this environment. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    };
  }

  try {
    const response = await fetch(`${config.url}/functions/v1/resend-magic-link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
      },
      body: JSON.stringify({
        email: normalizeEmail(rawEmail),
      }),
    });

    const payload = (await response.json().catch(() => null)) as {
      message?: string;
      resendCooldownSeconds?: number;
      retryAfterSeconds?: number;
    } | null;

    if (response.status === 429) {
      return {
        ok: false,
        kind: 'rate_limited',
        message:
          payload?.message ?? 'Please wait for the resend cooldown before requesting another link.',
        retryAfterSeconds: payload?.retryAfterSeconds ?? 60,
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        kind: 'network',
        message: 'Unable to request a fresh verification link right now. Please try again shortly.',
      };
    }

    return {
      ok: true,
      message:
        payload?.message ??
        'If your registration is confirmed, a fresh sign-in link has been sent.',
      resendCooldownSeconds: payload?.resendCooldownSeconds ?? 60,
    };
  } catch {
    return {
      ok: false,
      kind: 'network',
      message: 'Unable to reach the verification service. Please check your connection and retry.',
    };
  }
}

export async function fetchPublicEventStatus(): Promise<PublicEventStatus | null> {
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }

  const rpcResult = (await client.rpc('get_public_event_status')) as {
    data: unknown;
    error: unknown;
  };
  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    return null;
  }

  const row = rpcResult.data[0] as {
    event_name: string;
    registration_open: boolean;
    participants_frozen: boolean;
    assignments_locked: boolean;
    reveal_at_utc: string | null;
    timezone: string;
    reveal_activated_at: string | null;
  };

  return {
    eventName: row.event_name,
    registrationOpen: row.registration_open,
    participantsFrozen: row.participants_frozen,
    assignmentsLocked: row.assignments_locked,
    revealAtUtc: row.reveal_at_utc,
    timezone: row.timezone,
    revealActivatedAt: row.reveal_activated_at,
  };
}

export function formatUtcInEventTimezone(isoUtc: string | null, timezone: string): string {
  if (!isoUtc) {
    return 'To be announced by coordinator';
  }

  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone,
    }).format(new Date(isoUtc));
    return `${formatted} (${timezone})`;
  } catch {
    return `${isoUtc} (UTC)`;
  }
}

export function saveRegistrationConfirmation(session: RegistrationConfirmationSession): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

export function loadRegistrationConfirmation(): RegistrationConfirmationSession | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<RegistrationConfirmationSession>;
    if (
      typeof parsed.studentName === 'string' &&
      typeof parsed.regNo === 'string' &&
      typeof parsed.maskedEmail === 'string' &&
      typeof parsed.email === 'string' &&
      parsed.isLocked === true
    ) {
      return {
        studentName: parsed.studentName,
        regNo: parsed.regNo,
        maskedEmail: parsed.maskedEmail,
        email: parsed.email,
        isLocked: true,
        emailDispatched: Boolean(parsed.emailDispatched),
        resendCooldownSeconds: parsed.resendCooldownSeconds ?? 60,
        confirmedAtIso:
          typeof parsed.confirmedAtIso === 'string'
            ? parsed.confirmedAtIso
            : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}
