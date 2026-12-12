import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GENERIC_REGISTRATION_ERROR,
  processRegistrationClaim,
  type RegistrationDependencies,
} from '../../supabase/functions/_shared/registrationCore';
import {
  buildRevealNotificationEmail,
  processNotificationOutboxBatch,
  processRevealTrigger,
  type RevealOrchestrationDeps,
} from '../../supabase/functions/_shared/revealCore';
import type { Session } from '@supabase/supabase-js';
import { AuthContext } from '../lib/authContext';
import type { StudentProfile } from '../lib/studentApi';
import { AppRoutes } from '../App';

const e2eMocks = vi.hoisted(() => ({
  isConfigured: true,
  isAdmin: false,
  profile: null as StudentProfile | null,
  childError: null as Error | null,
  childResult: {
    childName: 'Meera Nair',
    childRegNo: '24CS108',
    revealActivatedAt: '2026-12-24T12:30:00.000Z',
    eventName: 'Christmas Child 2026',
    timezone: 'Asia/Kolkata',
  },
  submitRegistration: vi.fn(),
  freezeParticipants: vi.fn(),
  generateAssignments: vi.fn(),
  validateAssignments: vi.fn(),
  lockAssignments: vi.fn(),
  getAssignmentStatus: vi.fn(),
  listStudents: vi.fn(),
  getOverview: vi.fn(),
  getRevealStatus: vi.fn(),
  scheduleReveal: vi.fn(),
  activateRevealNow: vi.fn(),
  listNotifications: vi.fn(),
  retryFailedNotifications: vi.fn(),
}));

vi.mock('../lib/supabaseClient', () => ({
  isSupabaseConfigured: () => e2eMocks.isConfigured,
  getSupabaseClient: () => null,
  getSupabaseConfig: () =>
    e2eMocks.isConfigured ? { url: 'https://example.supabase.co', anonKey: 'public-anon' } : null,
}));

vi.mock('../lib/registrationApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/registrationApi')>();
  return {
    ...actual,
    submitStudentRegistration: e2eMocks.submitRegistration,
    resendStudentMagicLink: vi.fn().mockResolvedValue({
      status: 'accepted',
      message: 'If a registration matches this email, a verification link has been sent.',
      resendCooldownSeconds: 60,
    }),
  };
});

vi.mock('../lib/studentApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/studentApi')>();
  return {
    ...actual,
    fetchPublicEventStatus: vi.fn().mockResolvedValue({
      eventName: 'Christmas Child 2026',
      registrationOpen: true,
      participantsFrozen: false,
      assignmentsLocked: false,
      revealAtUtc: '2026-12-24T12:30:00.000Z',
      timezone: 'Asia/Kolkata',
      revealActivatedAt: null,
    }),
    fetchMyAssignedChild: vi.fn(() => {
      if (e2eMocks.childError) {
        return Promise.reject(e2eMocks.childError);
      }
      return Promise.resolve(e2eMocks.childResult);
    }),
  };
});

vi.mock('../lib/adminApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/adminApi')>();
  return {
    ...actual,
    checkIsCurrentUserAdmin: vi.fn(() => Promise.resolve(e2eMocks.isAdmin)),
    fetchAdminOverview: e2eMocks.getOverview,
    fetchAdminStudents: e2eMocks.listStudents,
    fetchAdminAssignmentStatus: e2eMocks.getAssignmentStatus,
    freezeAdminParticipants: e2eMocks.freezeParticipants,
    generateAdminAssignments: e2eMocks.generateAssignments,
    validateAdminAssignments: e2eMocks.validateAssignments,
    lockAdminAssignments: e2eMocks.lockAssignments,
    fetchAdminRevealStatus: e2eMocks.getRevealStatus,
    scheduleAdminReveal: e2eMocks.scheduleReveal,
    activateAdminRevealNow: e2eMocks.activateRevealNow,
    fetchAdminNotifications: e2eMocks.listNotifications,
    retryAdminFailedNotifications: e2eMocks.retryFailedNotifications,
  };
});

function renderRouteWithAuth(route: string, status: 'unauthenticated' | 'authenticated') {
  const mockSession =
    status === 'authenticated'
      ? ({ user: { id: 'user-1', email: 'ananya@campus.edu' } } as unknown as Session)
      : null;

  return render(
    <AuthContext.Provider
      value={{
        status,
        session: mockSession,
        profile: e2eMocks.profile,
        refreshProfile: vi.fn(() => Promise.resolve(e2eMocks.profile)),
        signOut: vi.fn(() => Promise.resolve()),
      }}
    >
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

const BASE_PROFILE: StudentProfile = {
  studentId: 'stu-1',
  regNo: '24CS001',
  fullName: 'Ananya Rao',
  email: 'ananya@campus.edu',
  maskedEmail: 'a****a@campus.edu',
  isLocked: true,
  emailVerified: true,
  emailVerifiedAt: '2026-12-10T09:00:00.000Z',
  registeredAt: '2026-12-10T08:55:00.000Z',
  eventName: 'Christmas Child 2026',
  registrationOpen: false,
  participantsFrozen: true,
  assignmentsLocked: true,
  revealAtUtc: '2026-12-24T12:30:00.000Z',
  timezone: 'Asia/Kolkata',
  revealActivatedAt: null,
};

describe('Phase 09 End-to-End, Security, and Fallback Acceptance Suite', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    e2eMocks.isConfigured = true;
    e2eMocks.isAdmin = false;
    e2eMocks.childError = null;
    e2eMocks.profile = { ...BASE_PROFILE };
    e2eMocks.listStudents.mockResolvedValue({ rows: [], totalCount: 0 });
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: undefined,
    });
  });

  it('completes the student registration, waiting, pre-reveal block, and post-reveal isolation flow', async () => {
    const user = userEvent.setup();
    e2eMocks.submitRegistration.mockResolvedValue({
      ok: true,
      data: {
        studentName: 'Ananya Rao',
        regNo: '24CS001',
        maskedEmail: 'a****a@campus.edu',
        isLocked: true,
        emailDispatched: true,
        resendCooldownSeconds: 60,
        lastSentAtMs: Date.now(),
      },
    });

    // 1. Register -> immediate locked confirmation without any child identity -> status screen
    const regRender = renderRouteWithAuth('/register', 'unauthenticated');
    await user.type(screen.getByLabelText(/registration number/i), '24cs001');
    await user.type(screen.getByLabelText(/email address/i), 'ananya@campus.edu');
    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(await screen.findByText('Ananya Rao')).toBeInTheDocument();
    expect(screen.getByText('Registration locked')).toBeInTheDocument();
    expect(screen.getByText(/remains hidden until the official reveal/i)).toBeInTheDocument();
    expect(screen.queryByText('Meera Nair')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Check your email status' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Check Your Email' }),
    ).toBeInTheDocument();
    regRender.unmount();

    // 2. Waiting dashboard shows countdown and hides reveal result before activation
    const dashRender = renderRouteWithAuth('/dashboard', 'authenticated');
    expect(
      await screen.findByRole('heading', { name: 'Your Surprise Is Being Prepared' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Meera Nair')).not.toBeInTheDocument();
    dashRender.unmount();

    // 3. Direct /reveal before activation blocks cleanly
    e2eMocks.childError = new Error('REVEAL_NOT_ACTIVE: reveal has not opened yet');
    const earlyRevealRender = renderRouteWithAuth('/reveal', 'authenticated');
    expect(await screen.findByText('Your gift is still wrapped')).toBeInTheDocument();
    expect(screen.queryByText('Meera Nair')).not.toBeInTheDocument();
    earlyRevealRender.unmount();

    // 4. Activated reveal shows ONLY assigned child + Mom remains secret notice
    e2eMocks.childError = null;
    e2eMocks.profile = {
      ...BASE_PROFILE,
      revealActivatedAt: '2026-12-24T12:30:00.000Z',
    };
    renderRouteWithAuth('/reveal', 'authenticated');
    expect(await screen.findByText('Meera Nair')).toBeInTheDocument();
    expect(screen.getByText('24CS108')).toBeInTheDocument();
    expect(screen.getByText(/your christmas mom remains secret/i)).toBeInTheDocument();
  });

  it('supports mobile + reduced-motion + WebGL-unavailable static fallback without blocking reveal identity', async () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn(
        (query: string) =>
          ({
            matches: query.includes('prefers-reduced-motion') || query.includes('max-width: 768px'),
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
          }) as unknown as MediaQueryList,
      ),
    });

    e2eMocks.profile = {
      ...BASE_PROFILE,
      revealActivatedAt: '2026-12-24T12:30:00.000Z',
    };

    renderRouteWithAuth('/reveal', 'authenticated');

    expect(await screen.findByText('Meera Nair')).toBeInTheDocument();
    expect(screen.getByText('24CS108')).toBeInTheDocument();
    expect(screen.getByText(/static gift presentation/i)).toBeInTheDocument();
  });

  it('enforces uniform non-enumerating errors across unknown and ineligible registrations', async () => {
    const precheckResults = [
      { claimable: false, studentId: null, fullName: null, regNo: null },
      { claimable: false, studentId: null, fullName: null, regNo: null },
    ];

    const responses: string[] = [];
    for (const precheck of precheckResults) {
      const deps: RegistrationDependencies = {
        checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, retryAfterSeconds: 0 }),
        precheckClaim: vi.fn().mockResolvedValue(precheck),
        createAuthUser: vi.fn(),
        deleteAuthUser: vi.fn(),
        claimRegistration: vi.fn(),
        sendMagicLinkEmail: vi.fn(),
        recordNotificationAttempt: vi.fn(),
      };
      const res = await processRegistrationClaim(deps, {
        regNo: '24CS999',
        email: 'probe@campus.edu',
        clientIp: '127.0.0.1',
      });
      if (res.body.status === 'rejected' || res.body.status === 'rate_limited') {
        responses.push(`${String(res.status)}:${res.body.message}`);
      } else {
        responses.push(String(res.status));
      }
    }

    expect(responses[0]).toBe(`400:${GENERIC_REGISTRATION_ERROR}`);
    expect(responses[1]).toBe(`400:${GENERIC_REGISTRATION_ERROR}`);
  });

  it('executes scheduled reveal + notification retry idempotently while hiding Mom-to-child links', async () => {
    let revealActivatedAt: string | null = null;
    let firstAttemptFails = true;
    const deliveryLog = [
      {
        id: 'notif-1',
        studentId: 'stu-1',
        studentName: 'Ananya Rao',
        recipientEmail: 'ananya@campus.edu',
        attempts: 0,
        state: 'queued' as 'queued' | 'failed' | 'sent',
      },
    ];

    const deps: RevealOrchestrationDeps = {
      verifyAdminCaller: vi.fn().mockResolvedValue({ userId: 'adm-1', email: 'coord@campus.edu' }),
      verifySchedulerSecret: vi.fn((secret) => secret === 'cron-secret-ok'),
      getScheduleState: vi.fn(() =>
        Promise.resolve({
          assignmentsLocked: true,
          revealAutoEnabled: true,
          revealAtUtc: '2026-12-24T12:30:00.000Z',
          revealActivatedAt,
        }),
      ),
      activateRevealCore: vi.fn(() => {
        const alreadyActive = revealActivatedAt !== null;
        const activatedAt = revealActivatedAt ?? '2026-12-24T12:30:01.000Z';
        revealActivatedAt = activatedAt;
        return Promise.resolve({
          activated: true,
          alreadyActive,
          revealActivatedAt: activatedAt,
          queuedCount: alreadyActive ? 0 : 1,
        });
      }),
      listQueuedRevealNotifications: vi.fn(() =>
        Promise.resolve(deliveryLog.filter((item) => item.state === 'queued')),
      ),
      buildSecureRevealLink: vi.fn(() => Promise.resolve('https://example.edu/#/reveal')),
      sendRevealNotificationEmail: vi.fn(() => {
        if (firstAttemptFails) {
          firstAttemptFails = false;
          return Promise.resolve({ sent: false, errorMessage: 'Temporary SMTP timeout' });
        }
        return Promise.resolve({ sent: true, providerMessageId: 'msg-retry-ok' });
      }),
      markNotificationAttempt: vi.fn<RevealOrchestrationDeps['markNotificationAttempt']>(
        ({ notificationId, sent, nextAttempts }) => {
          const row = deliveryLog.find((item) => item.id === notificationId);
          if (row) {
            row.attempts = nextAttempts;
            row.state = sent ? 'sent' : 'failed';
          }
          return Promise.resolve();
        },
      ),
    };

    // Scheduled trigger activates reveal even when SMTP fails on first delivery attempt
    const scheduled = await processRevealTrigger(deps, {
      mode: 'scheduler',
      authorizationHeader: null,
      schedulerSecretHeader: 'cron-secret-ok',
      nowMs: Date.parse('2026-12-24T12:30:05.000Z'),
    });

    expect(scheduled.status).toBe(200);
    if (scheduled.status === 200 && scheduled.body.status === 'activated') {
      expect(scheduled.body.delivery).toEqual({ attempted: 1, sent: 0, failed: 1 });
    }
    expect(revealActivatedAt).toBe('2026-12-24T12:30:01.000Z');

    // Manual admin re-trigger is idempotent and does not enqueue duplicate logical rows
    const manualReplay = await processRevealTrigger(deps, {
      mode: 'manual',
      authorizationHeader: 'Bearer admin-jwt',
      schedulerSecretHeader: null,
    });
    expect(manualReplay.status).toBe(200);
    if (manualReplay.status === 200 && manualReplay.body.status === 'activated') {
      expect(manualReplay.body.alreadyActive).toBe(true);
      expect(manualReplay.body.queuedCount).toBe(0);
    }

    // Admin requeues failed row and dispatches retry cleanly
    deliveryLog[0].state = 'queued';
    const retryBatch = await processNotificationOutboxBatch(deps);
    expect(retryBatch).toEqual({ attempted: 1, sent: 1, failed: 0 });
    expect(deliveryLog[0].attempts).toBe(2);

    // Email payload never discloses assigned child identity
    const mail = buildRevealNotificationEmail('Ananya Rao', 'https://example.edu/#/reveal');
    expect(mail.text).not.toContain('Meera Nair');
    expect(mail.text).not.toContain('24CS108');
  });

  it('completes the admin assignment freeze, generate, validate, and lock UI without exposing pairings', async () => {
    const user = userEvent.setup();
    e2eMocks.isAdmin = true;

    let assignmentState = {
      participantsFrozen: false,
      participantsFrozenAt: null as string | null,
      eligibleVerifiedCount: 24,
      minimumRequired: 2,
      assignmentsGenerated: false,
      assignmentsGeneratedAt: null as string | null,
      assignmentsValidated: false,
      assignmentsValidatedAt: null as string | null,
      assignmentsLocked: false,
      assignmentsLockedAt: null as string | null,
      assignmentCount: 0,
      revealActivatedAt: null as string | null,
    };

    e2eMocks.getAssignmentStatus.mockImplementation(() => Promise.resolve(assignmentState));
    e2eMocks.freezeParticipants.mockImplementation(() => {
      assignmentState = {
        ...assignmentState,
        participantsFrozen: true,
        participantsFrozenAt: '2026-12-23T09:00:00Z',
      };
      return Promise.resolve({ participantsFrozen: true, eligibleVerifiedCount: 24 });
    });
    e2eMocks.generateAssignments.mockImplementation(() => {
      assignmentState = {
        ...assignmentState,
        assignmentsGenerated: true,
        assignmentsGeneratedAt: '2026-12-23T09:05:00Z',
        assignmentCount: 24,
      };
      return Promise.resolve({ assignmentsGenerated: true, assignmentCount: 24 });
    });
    e2eMocks.validateAssignments.mockImplementation(() => {
      assignmentState = {
        ...assignmentState,
        assignmentsValidated: true,
        assignmentsValidatedAt: '2026-12-23T09:06:00Z',
      };
      return Promise.resolve({
        assignmentsValidated: true,
        participantCount: 24,
        assignmentCount: 24,
      });
    });
    e2eMocks.lockAssignments.mockImplementation(() => {
      assignmentState = {
        ...assignmentState,
        assignmentsLocked: true,
        assignmentsLockedAt: '2026-12-23T09:07:00Z',
      };
      return Promise.resolve({ assignmentsLocked: true, assignmentCount: 24 });
    });

    const assignRender = renderRouteWithAuth('/admin/assignments', 'authenticated');
    await user.click(await screen.findByRole('button', { name: /freeze participants/i }));
    await user.click(await screen.findByRole('button', { name: /confirm freeze/i }));
    await user.click(await screen.findByRole('button', { name: /generate draw/i }));
    await user.click(await screen.findByRole('button', { name: /validate cycle/i }));
    await user.click(await screen.findByRole('button', { name: /lock assignments/i }));
    await user.click(await screen.findByRole('button', { name: /confirm lock/i }));

    await waitFor(() => {
      expect(e2eMocks.lockAssignments).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText(/ready for reveal/i)).toBeInTheDocument();
    expect(screen.queryByText('Meera Nair')).not.toBeInTheDocument();
    assignRender.unmount();
  });
});
