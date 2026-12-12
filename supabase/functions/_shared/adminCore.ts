import { normalizeEmail, sha256Hex } from './registrationCore.ts';

export interface AdminActor {
  userId: string;
  email: string;
}

export interface EmailCorrectionRequestResult {
  requestId: string;
  registrationId: string;
  studentId: string;
  regNo: string;
  fullName: string;
  oldEmail: string;
  pendingEmail: string;
}

export interface FinalizeEmailCorrectionResult {
  ok: boolean;
  studentId: string | null;
  userId: string | null;
  regNo: string | null;
  newEmail: string | null;
  errorCode: string | null;
}

export interface AdminEmailCorrectionDeps {
  verifyAdminCaller: (authorizationHeader: string | null) => Promise<AdminActor | null>;
  requestEmailCorrection: (params: {
    actorUserId: string;
    actorEmail: string;
    studentId: string;
    newEmail: string;
    tokenHash: string;
    expiresAtIso: string;
  }) => Promise<EmailCorrectionRequestResult>;
  sendEmailVerificationLink: (params: {
    newEmail: string;
    fullName: string;
    regNo: string;
    verificationUrl: string;
  }) => Promise<{ sent: boolean; errorMessage?: string }>;
  siteUrl: string;
}

export interface ConfirmEmailChangeDeps {
  finalizeEmailCorrection: (tokenHash: string) => Promise<FinalizeEmailCorrectionResult>;
  updateAuthUserEmail: (userId: string, newEmail: string) => Promise<void>;
}

export function generateOpaqueTokenHex(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export async function processAdminEmailCorrectionRequest(
  deps: AdminEmailCorrectionDeps,
  input: {
    authorizationHeader: string | null;
    studentId: string;
    newEmail: string;
  },
): Promise<
  | {
      status: 200;
      body: {
        status: 'pending_verification';
        studentId: string;
        regNo: string;
        pendingEmail: string;
        verificationDispatched: boolean;
      };
    }
  | {
      status: 400 | 401 | 409;
      body: {
        status: 'error';
        message: string;
      };
    }
> {
  const actor = await deps.verifyAdminCaller(input.authorizationHeader);
  if (!actor) {
    return {
      status: 401,
      body: { status: 'error', message: 'Administrator authentication is required.' },
    };
  }

  const studentId = input.studentId.trim();
  const newEmail = normalizeEmail(input.newEmail);

  if (!isValidUuid(studentId) || !isValidEmail(newEmail)) {
    return {
      status: 400,
      body: { status: 'error', message: 'Provide a valid student ID and replacement email.' },
    };
  }

  const token = generateOpaqueTokenHex();
  const tokenHash = await sha256Hex(token);
  const expiresAtIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  let requestResult: EmailCorrectionRequestResult;
  try {
    requestResult = await deps.requestEmailCorrection({
      actorUserId: actor.userId,
      actorEmail: actor.email,
      studentId,
      newEmail,
      tokenHash,
      expiresAtIso,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to request email correction.';
    const isConflict = message.includes('EMAIL_IN_USE');
    return {
      status: isConflict ? 409 : 400,
      body: {
        status: 'error',
        message: isConflict
          ? 'That replacement email is already assigned or pending for another student.'
          : 'Unable to initiate email correction for this student.',
      },
    };
  }

  const cleanBase = deps.siteUrl.replace(/\/$/, '');
  const verificationUrl = `${cleanBase}/#/auth/callback?email_change_token=${encodeURIComponent(token)}`;
  const dispatch = await deps
    .sendEmailVerificationLink({
      newEmail: requestResult.pendingEmail,
      fullName: requestResult.fullName,
      regNo: requestResult.regNo,
      verificationUrl,
    })
    .catch(() => ({ sent: false }));

  return {
    status: 200,
    body: {
      status: 'pending_verification',
      studentId: requestResult.studentId,
      regNo: requestResult.regNo,
      pendingEmail: requestResult.pendingEmail,
      verificationDispatched: dispatch.sent,
    },
  };
}

export async function processConfirmEmailChange(
  deps: ConfirmEmailChangeDeps,
  rawToken: string,
): Promise<
  | {
      status: 200;
      body: {
        status: 'verified';
        regNo: string;
        newEmail: string;
      };
    }
  | {
      status: 400 | 410;
      body: {
        status: 'expired' | 'invalid';
        message: string;
      };
    }
> {
  const token = rawToken.trim();
  if (!/^[0-9a-f]{64}$/i.test(token)) {
    return {
      status: 400,
      body: { status: 'invalid', message: 'Verification link token is invalid.' },
    };
  }

  const tokenHash = await sha256Hex(token);
  const finalized = await deps.finalizeEmailCorrection(tokenHash);

  if (!finalized.ok || !finalized.userId || !finalized.newEmail || !finalized.regNo) {
    const expired =
      finalized.errorCode === 'TOKEN_EXPIRED' || finalized.errorCode === 'ALREADY_USED';
    return {
      status: expired ? 410 : 400,
      body: {
        status: expired ? 'expired' : 'invalid',
        message: expired
          ? 'This email verification link has expired or was already used.'
          : 'Unable to verify this email correction link.',
      },
    };
  }

  await deps.updateAuthUserEmail(finalized.userId, finalized.newEmail);

  return {
    status: 200,
    body: {
      status: 'verified',
      regNo: finalized.regNo,
      newEmail: finalized.newEmail,
    },
  };
}
