export interface RevealEmailPayload {
  subject: string;
  text: string;
  html: string;
}

export interface QueuedRevealNotification {
  id: string;
  studentId: string;
  studentName: string;
  recipientEmail: string;
  attempts: number;
}

export interface RevealScheduleState {
  assignmentsLocked: boolean;
  revealAutoEnabled: boolean;
  revealAtUtc: string | null;
  revealActivatedAt: string | null;
}

export interface RevealActivationResult {
  activated: boolean;
  alreadyActive: boolean;
  revealActivatedAt: string;
  queuedCount: number;
}

export interface RevealOrchestrationDeps {
  verifyAdminCaller: (
    authorizationHeader: string | null,
  ) => Promise<{ userId: string; email: string } | null>;
  verifySchedulerSecret: (secretHeader: string | null) => boolean;
  getScheduleState: () => Promise<RevealScheduleState>;
  activateRevealCore: (params: {
    actorUserId: string | null;
    actorEmail: string;
    triggerSource: 'manual' | 'scheduler';
  }) => Promise<RevealActivationResult>;
  listQueuedRevealNotifications: () => Promise<QueuedRevealNotification[]>;
  sendRevealNotificationEmail: (params: {
    recipientEmail: string;
    studentName: string;
    payload: RevealEmailPayload;
  }) => Promise<{ sent: boolean; providerMessageId?: string; errorMessage?: string }>;
  markNotificationAttempt: (params: {
    notificationId: string;
    sent: boolean;
    nextAttempts: number;
    providerMessageId?: string;
    errorMessage?: string;
  }) => Promise<void>;
  buildSecureRevealLink: (recipientEmail: string) => Promise<string>;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Builds the reveal notification email.
 * Never includes assigned child identity (name or reg no) — only a secure sign-in link.
 */
export function buildRevealNotificationEmail(
  studentName: string,
  secureLink: string,
): RevealEmailPayload {
  const safeName = studentName.trim() || 'Student';

  const text = [
    `Hello ${safeName},`,
    '',
    'The official Christmas Child reveal is now open!',
    'Open the secure link below and sign in to unwrap your gift and discover your assigned Christmas Child:',
    secureLink,
    '',
    'Your Christmas Mom remains a secret until the official gift exchange.',
  ].join('\n');

  const html = [
    `<p>Hello ${escapeHtml(safeName)},</p>`,
    '<p>The official <strong>Christmas Child</strong> reveal is now open!</p>',
    '<p>Use your secure link below to sign in, unwrap your gift, and discover your assigned Christmas Child:</p>',
    `<p><a href="${escapeHtml(secureLink)}">Open your Christmas Child reveal</a></p>`,
    '<p>Your Christmas Mom remains a secret until the official gift exchange.</p>',
  ].join('');

  return {
    subject: 'Your Christmas Child is waiting!',
    text,
    html,
  };
}

export async function processNotificationOutboxBatch(
  deps: Pick<
    RevealOrchestrationDeps,
    | 'listQueuedRevealNotifications'
    | 'buildSecureRevealLink'
    | 'sendRevealNotificationEmail'
    | 'markNotificationAttempt'
  >,
): Promise<{ attempted: number; sent: number; failed: number }> {
  const queued = await deps.listQueuedRevealNotifications();
  let sentCount = 0;
  let failedCount = 0;

  for (const item of queued) {
    const nextAttempts = item.attempts + 1;
    let delivery: { sent: boolean; providerMessageId?: string; errorMessage?: string };

    try {
      const secureLink = await deps.buildSecureRevealLink(item.recipientEmail);
      const payload = buildRevealNotificationEmail(item.studentName, secureLink);
      delivery = await deps.sendRevealNotificationEmail({
        recipientEmail: item.recipientEmail,
        studentName: item.studentName,
        payload,
      });
    } catch (err: unknown) {
      delivery = {
        sent: false,
        errorMessage: err instanceof Error ? err.message : 'Notification dispatch error',
      };
    }

    if (delivery.sent) {
      sentCount += 1;
    } else {
      failedCount += 1;
    }

    await deps.markNotificationAttempt({
      notificationId: item.id,
      sent: delivery.sent,
      nextAttempts,
      providerMessageId: delivery.providerMessageId,
      errorMessage: delivery.errorMessage,
    });
  }

  return {
    attempted: queued.length,
    sent: sentCount,
    failed: failedCount,
  };
}

export async function processRevealTrigger(
  deps: RevealOrchestrationDeps,
  input: {
    mode: 'manual' | 'scheduler';
    authorizationHeader: string | null;
    schedulerSecretHeader: string | null;
    nowMs?: number;
  },
): Promise<
  | {
      status: 200;
      body: {
        status: 'activated' | 'not_due';
        alreadyActive?: boolean;
        revealActivatedAt?: string;
        queuedCount?: number;
        delivery?: { attempted: number; sent: number; failed: number };
      };
    }
  | {
      status: 400 | 401;
      body: {
        status: 'error';
        message: string;
      };
    }
> {
  let actorUserId: string | null = null;
  let actorEmail = 'system-scheduler';

  if (input.mode === 'manual') {
    const admin = await deps.verifyAdminCaller(input.authorizationHeader);
    if (!admin) {
      return {
        status: 401,
        body: { status: 'error', message: 'Administrator authentication required.' },
      };
    }
    actorUserId = admin.userId;
    actorEmail = admin.email;
  } else {
    if (!deps.verifySchedulerSecret(input.schedulerSecretHeader)) {
      return {
        status: 401,
        body: { status: 'error', message: 'Invalid scheduler credential.' },
      };
    }

    const schedule = await deps.getScheduleState();
    if (!schedule.assignmentsLocked) {
      return {
        status: 400,
        body: { status: 'error', message: 'Assignments must be locked before reveal.' },
      };
    }

    if (!schedule.revealAutoEnabled || !schedule.revealAtUtc) {
      return {
        status: 200,
        body: { status: 'not_due' },
      };
    }

    const dueMs = Date.parse(schedule.revealAtUtc);
    const nowMs = input.nowMs ?? Date.now();
    if (!schedule.revealActivatedAt && (Number.isNaN(dueMs) || nowMs < dueMs)) {
      return {
        status: 200,
        body: { status: 'not_due' },
      };
    }
  }

  let activation: RevealActivationResult;
  try {
    activation = await deps.activateRevealCore({
      actorUserId,
      actorEmail,
      triggerSource: input.mode,
    });
  } catch (err: unknown) {
    return {
      status: 400,
      body: {
        status: 'error',
        message: err instanceof Error ? err.message : 'Unable to activate reveal.',
      },
    };
  }

  // Email delivery errors never roll back reveal activation
  const delivery = await processNotificationOutboxBatch(deps);

  return {
    status: 200,
    body: {
      status: 'activated',
      alreadyActive: activation.alreadyActive,
      revealActivatedAt: activation.revealActivatedAt,
      queuedCount: activation.queuedCount,
      delivery,
    },
  };
}
