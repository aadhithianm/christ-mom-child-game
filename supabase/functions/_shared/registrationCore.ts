export const GENERIC_REGISTRATION_ERROR =
  'Unable to complete registration with the details provided. Please check your registration number and email address, or contact the event administrator.';

export const GENERIC_RATE_LIMIT_ERROR =
  'Too many attempts. Please wait a moment before trying again.';

export const GENERIC_RESEND_MESSAGE =
  'If your registration is confirmed, a fresh sign-in link has been sent.';

export const RESEND_COOLDOWN_SECONDS = 60;

export interface RegistrationValidationResult {
  valid: boolean;
  regNo: string;
  email: string;
  fieldErrors: {
    regNo?: string;
    email?: string;
  };
}

export function normalizeRegNo(raw: string): string {
  return raw.trim().toUpperCase();
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateRegistrationInput(
  rawRegNo: string,
  rawEmail: string,
): RegistrationValidationResult {
  const regNo = normalizeRegNo(rawRegNo);
  const email = normalizeEmail(rawEmail);
  const fieldErrors: { regNo?: string; email?: string } = {};

  if (!regNo) {
    fieldErrors.regNo = 'Enter your student registration number.';
  } else if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(regNo)) {
    fieldErrors.regNo = 'Use 3 to 32 letters, numbers, hyphens, or underscores.';
  }

  if (!email) {
    fieldErrors.email = 'Enter your email address.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    fieldErrors.email = 'Enter a valid email address.';
  }

  return {
    valid: !fieldErrors.regNo && !fieldErrors.email,
    regNo,
    email,
    fieldErrors,
  };
}

export function maskEmailAddress(rawEmail: string): string {
  const email = normalizeEmail(rawEmail);
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) {
    return '***';
  }

  const localPart = email.slice(0, atIndex);
  const domainPart = email.slice(atIndex + 1);
  if (localPart.length <= 2) {
    return `${localPart.charAt(0) || '*'}***@${domainPart}`;
  }

  return `${localPart.slice(0, 2)}***@${domainPart}`;
}

export interface ConfirmationEmailPayload {
  subject: string;
  text: string;
  html: string;
}

export function buildRegistrationConfirmationEmail(
  studentName: string,
  regNo: string,
  signInLink?: string,
): ConfirmationEmailPayload {
  const safeName = studentName.trim() || 'Student';
  const safeRegNo = normalizeRegNo(regNo);
  const linkLine = signInLink
    ? `\n\nUse your private sign-in link to check your status:\n${signInLink}`
    : '';

  const text = [
    `Hello ${safeName},`,
    '',
    `Your registration (${safeRegNo}) for Christmas Child is confirmed and locked.`,
    'Your Christmas Child assignment remains hidden until the official reveal opens.',
    linkLine,
  ]
    .filter(Boolean)
    .join('\n');

  const html = [
    `<p>Hello ${escapeHtml(safeName)},</p>`,
    `<p>Your registration (<strong>${escapeHtml(safeRegNo)}</strong>) for <strong>Christmas Child</strong> is confirmed and locked.</p>`,
    `<p>Your Christmas Child assignment remains hidden until the official reveal opens.</p>`,
    signInLink
      ? `<p><a href="${escapeHtml(signInLink)}">Open your private Christmas Child status</a></p>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  return {
    subject: 'Your Christmas journey has begun!',
    text,
    html,
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface PrecheckClaimResult {
  claimable: boolean;
  studentId: string | null;
  fullName: string | null;
  regNo: string | null;
}

export interface AtomicClaimResult {
  ok: boolean;
  studentId: string | null;
  studentName: string | null;
  regNo: string | null;
  notificationId: string | null;
  errorCode: string | null;
}

export interface RegistrationDependencies {
  checkRateLimit: (
    keyHash: string,
    maxAttempts: number,
    windowSeconds: number,
    cooldownSeconds: number,
  ) => Promise<RateLimitCheckResult>;
  precheckClaim: (regNo: string, email: string) => Promise<PrecheckClaimResult>;
  createAuthUser: (
    email: string,
    fullName: string,
    regNo: string,
  ) => Promise<{ userId: string; createdNew: boolean }>;
  deleteAuthUser: (userId: string) => Promise<void>;
  claimRegistration: (regNo: string, email: string, userId: string) => Promise<AtomicClaimResult>;
  sendMagicLinkEmail: (
    email: string,
    fullName: string,
    regNo: string,
  ) => Promise<{ sent: boolean; providerMessageId?: string; errorMessage?: string }>;
  recordNotificationAttempt: (
    notificationId: string,
    sent: boolean,
    providerMessageId?: string,
    errorMessage?: string,
  ) => Promise<void>;
}

export type RegistrationHttpResult =
  | {
      status: 200;
      body: {
        status: 'registered';
        studentName: string;
        regNo: string;
        maskedEmail: string;
        isLocked: true;
        emailDispatched: boolean;
        resendCooldownSeconds: number;
      };
    }
  | {
      status: 400 | 429;
      body: {
        status: 'rejected' | 'rate_limited';
        message: string;
        retryAfterSeconds?: number;
      };
    };

export async function processRegistrationClaim(
  deps: RegistrationDependencies,
  input: {
    regNo: string;
    email: string;
    clientIp: string;
  },
): Promise<RegistrationHttpResult> {
  const validation = validateRegistrationInput(input.regNo, input.email);
  if (!validation.valid) {
    return {
      status: 400,
      body: {
        status: 'rejected',
        message: GENERIC_REGISTRATION_ERROR,
      },
    };
  }

  const ipKeyHash = await sha256Hex(`reg:ip:${input.clientIp}`);
  const ipLimit = await deps.checkRateLimit(ipKeyHash, 12, 600, 0);
  if (!ipLimit.allowed) {
    return {
      status: 429,
      body: {
        status: 'rate_limited',
        message: GENERIC_RATE_LIMIT_ERROR,
        retryAfterSeconds: ipLimit.retryAfterSeconds,
      },
    };
  }

  const pairKeyHash = await sha256Hex(`reg:pair:${validation.regNo}:${validation.email}`);
  const pairLimit = await deps.checkRateLimit(pairKeyHash, 5, 600, 0);
  if (!pairLimit.allowed) {
    return {
      status: 429,
      body: {
        status: 'rate_limited',
        message: GENERIC_RATE_LIMIT_ERROR,
        retryAfterSeconds: pairLimit.retryAfterSeconds,
      },
    };
  }

  const precheck = await deps.precheckClaim(validation.regNo, validation.email);
  if (!precheck.claimable || !precheck.fullName || !precheck.regNo) {
    return {
      status: 400,
      body: {
        status: 'rejected',
        message: GENERIC_REGISTRATION_ERROR,
      },
    };
  }

  let createdAuth: { userId: string; createdNew: boolean };
  try {
    createdAuth = await deps.createAuthUser(validation.email, precheck.fullName, precheck.regNo);
  } catch {
    return {
      status: 400,
      body: {
        status: 'rejected',
        message: GENERIC_REGISTRATION_ERROR,
      },
    };
  }

  const claim = await deps.claimRegistration(
    validation.regNo,
    validation.email,
    createdAuth.userId,
  );

  if (!claim.ok || !claim.studentName || !claim.regNo) {
    if (createdAuth.createdNew) {
      await deps.deleteAuthUser(createdAuth.userId).catch(() => undefined);
    }
    return {
      status: 400,
      body: {
        status: 'rejected',
        message: GENERIC_REGISTRATION_ERROR,
      },
    };
  }

  const dispatchResult = await deps
    .sendMagicLinkEmail(validation.email, claim.studentName, claim.regNo)
    .catch(
      (err: unknown): { sent: boolean; providerMessageId?: string; errorMessage?: string } => ({
        sent: false,
        errorMessage: err instanceof Error ? err.message : 'Email delivery error',
      }),
    );

  if (claim.notificationId) {
    await deps
      .recordNotificationAttempt(
        claim.notificationId,
        dispatchResult.sent,
        dispatchResult.providerMessageId,
        dispatchResult.errorMessage,
      )
      .catch(() => undefined);
  }

  // Record resend cooldown so immediate subsequent resend hits cooldown
  const resendCooldownKey = await sha256Hex(`resend:email:${validation.email}`);
  await deps
    .checkRateLimit(resendCooldownKey, 5, 900, RESEND_COOLDOWN_SECONDS)
    .catch(() => undefined);

  return {
    status: 200,
    body: {
      status: 'registered',
      studentName: claim.studentName,
      regNo: claim.regNo,
      maskedEmail: maskEmailAddress(validation.email),
      isLocked: true,
      emailDispatched: dispatchResult.sent,
      resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
    },
  };
}
