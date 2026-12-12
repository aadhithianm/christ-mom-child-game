import { describe, expect, it } from 'vitest';
import {
  GENERIC_REGISTRATION_ERROR,
  buildRegistrationConfirmationEmail,
  processRegistrationClaim,
  type RegistrationDependencies,
} from './registrationCore';

interface SeedStudent {
  id: string;
  regNo: string;
  fullName: string;
  isEligible: boolean;
}

function createInMemoryHarness(options?: { failEmail?: boolean; blockRateLimit?: boolean }) {
  const students: SeedStudent[] = [
    { id: 'stu-1', regNo: '26PCA001', fullName: 'Aarav Sharma', isEligible: true },
    { id: 'stu-2', regNo: '26PCA002', fullName: 'Meera Krishnan', isEligible: true },
    { id: 'stu-3', regNo: '26PCA003', fullName: 'Ineligible Student', isEligible: false },
  ];
  const registrations = new Map<string, { studentId: string; email: string; userId: string }>();
  const authUsers = new Set<string>();
  const notifications = new Map<string, { sent: boolean; errorMessage?: string }>();
  let userSeq = 0;

  const deps: RegistrationDependencies = {
    checkRateLimit() {
      return Promise.resolve(
        options?.blockRateLimit
          ? { allowed: false, retryAfterSeconds: 45 }
          : { allowed: true, retryAfterSeconds: 0 },
      );
    },

    precheckClaim(regNo, email) {
      const student = students.find((s) => s.regNo === regNo);
      if (!student || !student.isEligible) {
        return Promise.resolve({ claimable: false, studentId: null, fullName: null, regNo: null });
      }
      const alreadyClaimed = Array.from(registrations.values()).some(
        (r) => r.studentId === student.id || r.email === email,
      );
      if (alreadyClaimed) {
        return Promise.resolve({ claimable: false, studentId: null, fullName: null, regNo: null });
      }
      return Promise.resolve({
        claimable: true,
        studentId: student.id,
        fullName: student.fullName,
        regNo: student.regNo,
      });
    },

    createAuthUser() {
      userSeq += 1;
      const userId = `user-${String(userSeq)}`;
      authUsers.add(userId);
      return Promise.resolve({ userId, createdNew: true });
    },

    deleteAuthUser(userId) {
      authUsers.delete(userId);
      return Promise.resolve();
    },

    claimRegistration(regNo, email, userId) {
      // Synchronous check+insert simulates PostgreSQL row lock + unique constraint atomicity
      const student = students.find((s) => s.regNo === regNo);
      if (!student || !student.isEligible) {
        return Promise.resolve({
          ok: false,
          studentId: null,
          studentName: null,
          regNo: null,
          notificationId: null,
          errorCode: 'NOT_ELIGIBLE',
        });
      }

      const duplicate = Array.from(registrations.values()).some(
        (r) => r.studentId === student.id || r.email === email,
      );
      if (duplicate) {
        return Promise.resolve({
          ok: false,
          studentId: null,
          studentName: null,
          regNo: null,
          notificationId: null,
          errorCode: 'ALREADY_CLAIMED',
        });
      }

      registrations.set(student.id, { studentId: student.id, email, userId });
      const notificationId = `notif-${student.id}`;
      notifications.set(notificationId, { sent: false });

      return Promise.resolve({
        ok: true,
        studentId: student.id,
        studentName: student.fullName,
        regNo: student.regNo,
        notificationId,
        errorCode: null,
      });
    },

    sendMagicLinkEmail() {
      if (options?.failEmail) {
        return Promise.resolve({ sent: false, errorMessage: 'SMTP unavailable' });
      }
      return Promise.resolve({ sent: true, providerMessageId: 'msg-123' });
    },

    recordNotificationAttempt(notificationId, sent, _providerId, errorMessage) {
      notifications.set(notificationId, { sent, errorMessage });
      return Promise.resolve();
    },
  };

  return { deps, registrations, authUsers, notifications };
}

describe('registrationCore security and concurrency', () => {
  it('registers an eligible seed student, derives verified name, and locks identity', async () => {
    const { deps, registrations, authUsers, notifications } = createInMemoryHarness();

    const result = await processRegistrationClaim(deps, {
      regNo: ' 26pca001 ',
      email: 'Aarav@Campus.edu',
      clientIp: '203.0.113.10',
    });

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.body).toEqual({
        status: 'registered',
        studentName: 'Aarav Sharma',
        regNo: '26PCA001',
        maskedEmail: 'aa***@campus.edu',
        isLocked: true,
        emailDispatched: true,
        resendCooldownSeconds: 60,
      });
    }
    expect(registrations.size).toBe(1);
    expect(authUsers.size).toBe(1);
    expect(notifications.get('notif-stu-1')?.sent).toBe(true);
  });

  it('returns an identical non-enumerating error for unknown, ineligible, claimed, and duplicate emails', async () => {
    const { deps, authUsers } = createInMemoryHarness();

    await processRegistrationClaim(deps, {
      regNo: '26PCA001',
      email: 'aarav@campus.edu',
      clientIp: '203.0.113.10',
    });

    const unknownReg = await processRegistrationClaim(deps, {
      regNo: '99UNKNOWN',
      email: 'someone@campus.edu',
      clientIp: '203.0.113.11',
    });
    const ineligibleReg = await processRegistrationClaim(deps, {
      regNo: '26PCA003',
      email: 'ineligible@campus.edu',
      clientIp: '203.0.113.12',
    });
    const alreadyClaimedReg = await processRegistrationClaim(deps, {
      regNo: '26PCA001',
      email: 'other@campus.edu',
      clientIp: '203.0.113.13',
    });
    const duplicateEmailReg = await processRegistrationClaim(deps, {
      regNo: '26PCA002',
      email: 'aarav@campus.edu',
      clientIp: '203.0.113.14',
    });

    for (const res of [unknownReg, ineligibleReg, alreadyClaimedReg, duplicateEmailReg]) {
      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        status: 'rejected',
        message: GENERIC_REGISTRATION_ERROR,
      });
    }

    // No orphan auth users created for any rejected claim
    expect(authUsers.size).toBe(1);
  });

  it('prevents duplicate registration in concurrent race and cleans up orphan auth user', async () => {
    const { deps, registrations, authUsers } = createInMemoryHarness();

    const [first, second] = await Promise.all([
      processRegistrationClaim(deps, {
        regNo: '26PCA001',
        email: 'first@campus.edu',
        clientIp: '203.0.113.20',
      }),
      processRegistrationClaim(deps, {
        regNo: '26PCA001',
        email: 'second@campus.edu',
        clientIp: '203.0.113.21',
      }),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 400]);
    expect(registrations.size).toBe(1);
    expect(authUsers.size).toBe(1);
  });

  it('keeps registration locked even if initial email delivery fails', async () => {
    const { deps, registrations, notifications } = createInMemoryHarness({ failEmail: true });

    const result = await processRegistrationClaim(deps, {
      regNo: '26PCA002',
      email: 'meera@campus.edu',
      clientIp: '203.0.113.30',
    });

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.body.isLocked).toBe(true);
      expect(result.body.emailDispatched).toBe(false);
    }
    expect(registrations.size).toBe(1);
    expect(notifications.get('notif-stu-2')).toEqual({
      sent: false,
      errorMessage: 'SMTP unavailable',
    });
  });

  it('enforces rate limits with 429 response', async () => {
    const { deps } = createInMemoryHarness({ blockRateLimit: true });

    const result = await processRegistrationClaim(deps, {
      regNo: '26PCA001',
      email: 'aarav@campus.edu',
      clientIp: '203.0.113.40',
    });

    expect(result.status).toBe(429);
    if (result.status === 429) {
      expect(result.body.retryAfterSeconds).toBe(45);
    }
  });

  it('builds confirmation email with required subject and no assignment disclosure', () => {
    const email = buildRegistrationConfirmationEmail(
      'Aarav Sharma',
      '26PCA001',
      'https://example.edu/#/auth/callback',
    );

    expect(email.subject).toBe('Your Christmas journey has begun!');
    expect(email.text).toContain('Aarav Sharma');
    expect(email.text).toContain('26PCA001');
    expect(email.text).toContain('remains hidden until the official reveal');
    expect(email.text).not.toMatch(/assigned child|your mom/i);
  });
});
