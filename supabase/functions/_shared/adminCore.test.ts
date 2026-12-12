import { describe, expect, it } from 'vitest';
import {
  processAdminEmailCorrectionRequest,
  processConfirmEmailChange,
  type AdminEmailCorrectionDeps,
  type ConfirmEmailChangeDeps,
} from './adminCore';

describe('adminCore email correction and verification', () => {
  it('rejects unauthenticated or non-admin callers', async () => {
    const deps: AdminEmailCorrectionDeps = {
      siteUrl: 'https://example.edu',
      verifyAdminCaller: () => Promise.resolve(null),
      requestEmailCorrection: () => Promise.reject(new Error('Should not run')),
      sendEmailVerificationLink: () => Promise.resolve({ sent: true }),
    };

    const result = await processAdminEmailCorrectionRequest(deps, {
      authorizationHeader: 'Bearer student-token',
      studentId: '11111111-1111-4111-8111-111111111111',
      newEmail: 'updated@campus.edu',
    });

    expect(result.status).toBe(401);
  });

  it('keeps old email authoritative until new address token is verified and preserves identity UUIDs', async () => {
    const registration = {
      id: 'reg-stable-1',
      studentId: '11111111-1111-4111-8111-111111111111',
      userId: 'user-stable-1',
      regNo: '26PCA001',
      fullName: 'Aarav Sharma',
      email: 'old@campus.edu',
      pendingEmail: null as string | null,
    };
    const tokenStore = new Map<string, { newEmail: string; used: boolean; expired: boolean }>();
    const auditLogs: Array<{ action: string; oldEmail: string; newEmail: string }> = [];
    let capturedVerificationUrl = '';
    let authEmail = 'old@campus.edu';

    const requestDeps: AdminEmailCorrectionDeps = {
      siteUrl: 'https://example.edu/christ-mom-child-game',
      verifyAdminCaller: (header) =>
        Promise.resolve(
          header === 'Bearer admin-jwt' ? { userId: 'admin-1', email: 'coord@campus.edu' } : null,
        ),
      requestEmailCorrection(params) {
        if (params.newEmail === 'taken@campus.edu') {
          return Promise.reject(new Error('EMAIL_IN_USE'));
        }
        registration.pendingEmail = params.newEmail;
        tokenStore.set(params.tokenHash, {
          newEmail: params.newEmail,
          used: false,
          expired: false,
        });
        auditLogs.push({
          action: 'EMAIL_CORRECTION_REQUESTED',
          oldEmail: registration.email,
          newEmail: params.newEmail,
        });
        return Promise.resolve({
          requestId: 'req-1',
          registrationId: registration.id,
          studentId: registration.studentId,
          regNo: registration.regNo,
          fullName: registration.fullName,
          oldEmail: registration.email,
          pendingEmail: params.newEmail,
        });
      },
      sendEmailVerificationLink({ verificationUrl }) {
        capturedVerificationUrl = verificationUrl;
        return Promise.resolve({ sent: true });
      },
    };

    const conflict = await processAdminEmailCorrectionRequest(requestDeps, {
      authorizationHeader: 'Bearer admin-jwt',
      studentId: registration.studentId,
      newEmail: 'taken@campus.edu',
    });
    expect(conflict.status).toBe(409);

    const reqRes = await processAdminEmailCorrectionRequest(requestDeps, {
      authorizationHeader: 'Bearer admin-jwt',
      studentId: registration.studentId,
      newEmail: 'new@campus.edu',
    });

    expect(reqRes.status).toBe(200);
    // Old email stays authoritative until verification link completes
    expect(registration.email).toBe('old@campus.edu');
    expect(registration.pendingEmail).toBe('new@campus.edu');
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]?.action).toBe('EMAIL_CORRECTION_REQUESTED');

    const tokenMatch = /email_change_token=([0-9a-f]+)/i.exec(capturedVerificationUrl);
    expect(tokenMatch?.[1]).toBeTruthy();
    const rawToken = tokenMatch?.[1] ?? '';

    const confirmDeps: ConfirmEmailChangeDeps = {
      finalizeEmailCorrection(tokenHash) {
        const entry = tokenStore.get(tokenHash);
        if (!entry) {
          return Promise.resolve({
            ok: false,
            studentId: null,
            userId: null,
            regNo: null,
            newEmail: null,
            errorCode: 'INVALID_TOKEN',
          });
        }
        if (entry.used) {
          return Promise.resolve({
            ok: false,
            studentId: null,
            userId: null,
            regNo: null,
            newEmail: null,
            errorCode: 'ALREADY_USED',
          });
        }
        entry.used = true;
        const previousEmail = registration.email;
        registration.email = entry.newEmail;
        registration.pendingEmail = null;
        auditLogs.push({
          action: 'EMAIL_CORRECTION_VERIFIED',
          oldEmail: previousEmail,
          newEmail: entry.newEmail,
        });
        return Promise.resolve({
          ok: true,
          studentId: registration.studentId,
          userId: registration.userId,
          regNo: registration.regNo,
          newEmail: entry.newEmail,
          errorCode: null,
        });
      },
      updateAuthUserEmail(_userId, nextEmail) {
        authEmail = nextEmail;
        return Promise.resolve();
      },
    };

    const confirmRes = await processConfirmEmailChange(confirmDeps, rawToken);
    expect(confirmRes.status).toBe(200);
    expect(registration.email).toBe('new@campus.edu');
    expect(registration.pendingEmail).toBeNull();
    expect(registration.studentId).toBe('11111111-1111-4111-8111-111111111111');
    expect(registration.userId).toBe('user-stable-1');
    expect(authEmail).toBe('new@campus.edu');
    expect(auditLogs.map((entry) => entry.action)).toEqual([
      'EMAIL_CORRECTION_REQUESTED',
      'EMAIL_CORRECTION_VERIFIED',
    ]);

    // Replay of single-use token is rejected
    const replay = await processConfirmEmailChange(confirmDeps, rawToken);
    expect(replay.status).toBe(410);
  });
});
