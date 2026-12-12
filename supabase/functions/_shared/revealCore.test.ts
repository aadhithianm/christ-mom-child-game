import { describe, expect, it } from 'vitest';
import {
  buildRevealNotificationEmail,
  processNotificationOutboxBatch,
  processRevealTrigger,
  type QueuedRevealNotification,
  type RevealOrchestrationDeps,
} from './revealCore';

function createRevealHarness(options?: {
  assignmentsLocked?: boolean;
  revealAutoEnabled?: boolean;
  revealAtUtc?: string | null;
  failEmailForStudentIds?: Set<string>;
}) {
  let revealActivatedAt: string | null = null;
  const outbox = new Map<
    string,
    {
      id: string;
      studentId: string;
      studentName: string;
      recipientEmail: string;
      notificationType: 'reveal_notification';
      deliveryState: 'queued' | 'sent' | 'failed';
      attempts: number;
      lastError?: string;
    }
  >();

  const participants = [
    { studentId: 'stu-1', fullName: 'Aarav Sharma', email: 'aarav@campus.edu' },
    { studentId: 'stu-2', fullName: 'Meera Krishnan', email: 'meera@campus.edu' },
  ];

  const failSet = options?.failEmailForStudentIds ?? new Set<string>();

  const deps: RevealOrchestrationDeps = {
    verifyAdminCaller: (header) =>
      Promise.resolve(
        header === 'Bearer admin-jwt' ? { userId: 'admin-1', email: 'coord@campus.edu' } : null,
      ),
    verifySchedulerSecret: (secret) => secret === 'sched-secret',
    getScheduleState: () =>
      Promise.resolve({
        assignmentsLocked: options?.assignmentsLocked ?? true,
        revealAutoEnabled: options?.revealAutoEnabled ?? true,
        revealAtUtc: options?.revealAtUtc ?? '2026-12-20T12:30:00.000Z',
        revealActivatedAt,
      }),
    activateRevealCore() {
      if (!(options?.assignmentsLocked ?? true)) {
        return Promise.reject(new Error('ASSIGNMENTS_NOT_LOCKED'));
      }
      if (revealActivatedAt) {
        return Promise.resolve({
          activated: true,
          alreadyActive: true,
          revealActivatedAt,
          queuedCount: 0,
        });
      }
      revealActivatedAt = '2026-12-20T12:30:01.000Z';
      for (const p of participants) {
        const key = `reveal:${p.studentId}`;
        if (!outbox.has(key)) {
          outbox.set(key, {
            id: `notif-${p.studentId}`,
            studentId: p.studentId,
            studentName: p.fullName,
            recipientEmail: p.email,
            notificationType: 'reveal_notification',
            deliveryState: 'queued',
            attempts: 0,
          });
        }
      }
      return Promise.resolve({
        activated: true,
        alreadyActive: false,
        revealActivatedAt,
        queuedCount: participants.length,
      });
    },
    listQueuedRevealNotifications: () =>
      Promise.resolve(
        Array.from(outbox.values())
          .filter((item) => item.deliveryState === 'queued')
          .map((item): QueuedRevealNotification => ({
            id: item.id,
            studentId: item.studentId,
            studentName: item.studentName,
            recipientEmail: item.recipientEmail,
            attempts: item.attempts,
          })),
      ),
    buildSecureRevealLink: () => Promise.resolve('https://example.edu/#/reveal'),
    sendRevealNotificationEmail({ recipientEmail }) {
      const target = participants.find((p) => p.email === recipientEmail);
      if (target && failSet.has(target.studentId)) {
        return Promise.resolve({ sent: false, errorMessage: 'SMTP temporary 421' });
      }
      return Promise.resolve({ sent: true, providerMessageId: `msg-${recipientEmail}` });
    },
    markNotificationAttempt({ notificationId, sent, nextAttempts, errorMessage }) {
      for (const row of outbox.values()) {
        if (row.id === notificationId) {
          row.deliveryState = sent ? 'sent' : 'failed';
          row.attempts = nextAttempts;
          row.lastError = errorMessage;
        }
      }
      return Promise.resolve();
    },
  };

  return {
    deps,
    outbox,
    getRevealActivatedAt: () => revealActivatedAt,
    requeueFailed: () => {
      for (const row of outbox.values()) {
        if (row.deliveryState === 'failed') {
          row.deliveryState = 'queued';
        }
      }
    },
  };
}

describe('revealCore activation, idempotency, and outbox retries', () => {
  it('blocks activation if assignments are not locked', async () => {
    const { deps } = createRevealHarness({ assignmentsLocked: false });

    const res = await processRevealTrigger(deps, {
      mode: 'manual',
      authorizationHeader: 'Bearer admin-jwt',
      schedulerSecretHeader: null,
    });

    expect(res.status).toBe(400);
  });

  it('handles scheduled/manual race idempotently without duplicating notifications', async () => {
    const { deps, outbox, getRevealActivatedAt } = createRevealHarness({
      revealAtUtc: '2026-12-20T12:30:00.000Z',
    });

    const beforeDue = await processRevealTrigger(deps, {
      mode: 'scheduler',
      authorizationHeader: null,
      schedulerSecretHeader: 'sched-secret',
      nowMs: Date.parse('2026-12-20T12:00:00.000Z'),
    });
    expect(beforeDue.status).toBe(200);
    if (beforeDue.status === 200) {
      expect(beforeDue.body.status).toBe('not_due');
    }
    expect(getRevealActivatedAt()).toBeNull();

    const [schedRes, manualRes] = await Promise.all([
      processRevealTrigger(deps, {
        mode: 'scheduler',
        authorizationHeader: null,
        schedulerSecretHeader: 'sched-secret',
        nowMs: Date.parse('2026-12-20T12:31:00.000Z'),
      }),
      processRevealTrigger(deps, {
        mode: 'manual',
        authorizationHeader: 'Bearer admin-jwt',
        schedulerSecretHeader: null,
      }),
    ]);

    expect(schedRes.status).toBe(200);
    expect(manualRes.status).toBe(200);
    expect(getRevealActivatedAt()).toBe('2026-12-20T12:30:01.000Z');
    // Exactly one logical notification per participant
    expect(outbox.size).toBe(2);
  });

  it('keeps reveal active if email fails and retries failed rows without duplicating sent rows', async () => {
    const failSet = new Set<string>(['stu-2']);
    const { deps, outbox, getRevealActivatedAt, requeueFailed } = createRevealHarness({
      failEmailForStudentIds: failSet,
    });

    const res = await processRevealTrigger(deps, {
      mode: 'manual',
      authorizationHeader: 'Bearer admin-jwt',
      schedulerSecretHeader: null,
    });

    expect(res.status).toBe(200);
    expect(getRevealActivatedAt()).toBe('2026-12-20T12:30:01.000Z');
    if (res.status === 200) {
      expect(res.body.delivery).toEqual({ attempted: 2, sent: 1, failed: 1 });
    }

    // Fix provider & retry failed only
    failSet.clear();
    requeueFailed();
    const retryResult = await processNotificationOutboxBatch(deps);

    expect(retryResult).toEqual({ attempted: 1, sent: 1, failed: 0 });
    expect(outbox.size).toBe(2);
    expect(outbox.get('reveal:stu-1')?.attempts).toBe(1);
    expect(outbox.get('reveal:stu-2')?.attempts).toBe(2);
  });

  it('builds reveal email with secure link only and zero child identity', () => {
    const payload = buildRevealNotificationEmail('Aarav Sharma', 'https://example.edu/#/reveal');

    expect(payload.subject).toBe('Your Christmas Child is waiting!');
    expect(payload.text).toContain('Aarav Sharma');
    expect(payload.text).toContain('https://example.edu/#/reveal');
    expect(payload.text).not.toMatch(/26PCA|Rohan|Meera/i);
  });
});
