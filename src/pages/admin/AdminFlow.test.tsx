import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as adminApi from '../../lib/adminApi';
import { AuthContext, type AuthContextValue } from '../../lib/authContext';
import * as supabaseClientModule from '../../lib/supabaseClient';
import { AdminAuditPage } from './AdminAuditPage';
import { AdminNotificationsPage } from './AdminNotificationsPage';
import { AdminOverviewPage } from './AdminOverviewPage';
import { AdminStudentsPage } from './AdminStudentsPage';

function renderAdminRoute(ui: React.ReactElement, route: string, auth: AuthContextValue) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route element={ui} path={route} />
          <Route element={<div>Home</div>} path="/" />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

const ADMIN_AUTH: AuthContextValue = {
  status: 'authenticated',
  session: { access_token: 'admin-jwt' } as AuthContextValue['session'],
  profile: null,
  refreshProfile: () => Promise.resolve(null),
  signOut: () => Promise.resolve(),
};

describe('Phase 06 admin authorization and operational views', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks non-admin authenticated users from /admin without calling overview RPC', async () => {
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(adminApi, 'checkIsCurrentUserAdmin').mockResolvedValue(false);
    const overviewSpy = vi.spyOn(adminApi, 'fetchAdminOverview');

    renderAdminRoute(<AdminOverviewPage />, '/admin', ADMIN_AUTH);

    await waitFor(() => {
      expect(screen.getByText('Administrator access denied')).toBeInTheDocument();
    });
    expect(overviewSpy).not.toHaveBeenCalled();
  });

  it('prompts unauthenticated visitor to sign in as administrator', async () => {
    const user = userEvent.setup();
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(adminApi, 'sendAdminSignInLink').mockResolvedValue({
      ok: true,
      message:
        'If this email belongs to an authorized administrator, a sign-in link has been sent.',
    });

    renderAdminRoute(<AdminOverviewPage />, '/admin', {
      status: 'unauthenticated',
      session: null,
      profile: null,
      refreshProfile: () => Promise.resolve(null),
      signOut: () => Promise.resolve(),
    });

    expect(
      screen.getByRole('heading', { name: 'Administrator Sign-In Required' }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/administrator email/i), 'coord@campus.edu');
    await user.click(screen.getByRole('button', { name: 'Send admin sign-in link' }));

    await waitFor(() => {
      expect(
        screen.getByText(/if this email belongs to an authorized administrator/i),
      ).toBeInTheDocument();
    });
  });

  it('supports administrator username and password sign-in via server-checked auth', async () => {
    const user = userEvent.setup();
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    const pwdSpy = vi
      .spyOn(adminApi, 'signInAdminWithPassword')
      .mockResolvedValue({ ok: true, message: 'Administrator session verified.' });

    expect(adminApi.resolveAdminLoginEmail('iamsanta')).toBe('iamsanta@admin.christmaschild.local');

    renderAdminRoute(<AdminOverviewPage />, '/admin', {
      status: 'unauthenticated',
      session: null,
      profile: null,
      refreshProfile: () => Promise.resolve(null),
      signOut: () => Promise.resolve(),
    });

    await user.type(screen.getByLabelText(/administrator username or email/i), 'iamsanta');
    await user.type(screen.getByLabelText(/administrator password/i), 'test-coordinator-secret');
    await user.click(screen.getByRole('button', { name: 'Sign in with password' }));

    await waitFor(() => {
      expect(pwdSpy).toHaveBeenCalledWith('iamsanta', 'test-coordinator-secret');
    });
  });

  it('renders live admin overview counts without assignment mappings', async () => {
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(adminApi, 'checkIsCurrentUserAdmin').mockResolvedValue(true);
    vi.spyOn(adminApi, 'fetchAdminOverview').mockResolvedValue({
      eventName: 'Christmas Child 2026',
      registrationOpen: true,
      participantsFrozen: false,
      assignmentsGenerated: false,
      assignmentsLocked: false,
      revealAtUtc: '2026-12-24T12:30:00.000Z',
      timezone: 'Asia/Kolkata',
      revealActivatedAt: null,
      eligibleCount: 58,
      registeredCount: 41,
      verifiedCount: 39,
      pendingVerificationCount: 2,
      notificationsSent: 39,
      notificationsPending: 1,
      notificationsFailed: 1,
    });

    const { container } = renderAdminRoute(<AdminOverviewPage />, '/admin', ADMIN_AUTH);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Christmas Child 2026' })).toBeInTheDocument();
    });
    expect(screen.getByText('58')).toBeInTheDocument();
    expect(screen.getByText('41')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/assigned mom|mom -> child/i);
  });

  it('allows authorized admin to toggle eligibility and request pending email correction', async () => {
    const user = userEvent.setup();
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(adminApi, 'checkIsCurrentUserAdmin').mockResolvedValue(true);
    vi.spyOn(adminApi, 'fetchAdminStudents').mockResolvedValue({
      totalCount: 1,
      rows: [
        {
          studentId: '11111111-1111-4111-8111-111111111111',
          regNo: '26PCA001',
          fullName: 'Aarav Sharma',
          isEligible: true,
          registrationId: 'reg-1',
          email: 'old@campus.edu',
          pendingEmail: null,
          isLocked: true,
          emailVerified: true,
          registeredAt: '2026-12-12T04:00:00.000Z',
        },
      ],
    });
    const eligibilitySpy = vi
      .spyOn(adminApi, 'updateStudentEligibility')
      .mockResolvedValue(undefined);
    const correctionSpy = vi.spyOn(adminApi, 'requestAdminEmailCorrection').mockResolvedValue({
      pendingEmail: 'new@campus.edu',
      regNo: '26PCA001',
      verificationDispatched: true,
    });

    renderAdminRoute(<AdminStudentsPage />, '/admin/students', ADMIN_AUTH);

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Mark ineligible' }));
    expect(eligibilitySpy).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111', false);

    await user.click(screen.getByRole('button', { name: 'Correct email' }));
    await user.type(screen.getByLabelText(/new email address/i), 'new@campus.edu');
    await user.click(screen.getByRole('button', { name: /send verification & log audit/i }));

    await waitFor(() => {
      expect(correctionSpy).toHaveBeenCalledWith({
        studentId: '11111111-1111-4111-8111-111111111111',
        newEmail: 'new@campus.edu',
      });
    });
    expect(screen.getByText(/existing email stays active until verified/i)).toBeInTheDocument();
  });

  it('renders live notification queue and audit logs without assignment data', async () => {
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(adminApi, 'checkIsCurrentUserAdmin').mockResolvedValue(true);
    vi.spyOn(adminApi, 'fetchAdminOverview').mockResolvedValue({
      eventName: 'Christmas Child 2026',
      registrationOpen: true,
      participantsFrozen: false,
      assignmentsGenerated: false,
      assignmentsLocked: false,
      revealAtUtc: null,
      timezone: 'Asia/Kolkata',
      revealActivatedAt: null,
      eligibleCount: 58,
      registeredCount: 10,
      verifiedCount: 9,
      pendingVerificationCount: 1,
      notificationsSent: 9,
      notificationsPending: 0,
      notificationsFailed: 1,
    });
    vi.spyOn(adminApi, 'fetchAdminNotifications').mockResolvedValue({
      totalCount: 1,
      rows: [
        {
          id: 'notif-1',
          studentId: 'stu-1',
          regNo: '26PCA001',
          fullName: 'Aarav Sharma',
          notificationType: 'registration_confirmation',
          recipientEmail: 'aarav@campus.edu',
          deliveryState: 'sent',
          attempts: 1,
          lastError: null,
          createdAt: '2026-12-12T04:00:00.000Z',
          sentAt: '2026-12-12T04:00:05.000Z',
        },
      ],
    });
    vi.spyOn(adminApi, 'fetchAdminAuditLogs').mockResolvedValue({
      totalCount: 1,
      rows: [
        {
          id: 'audit-1',
          actorEmail: 'coord@campus.edu',
          action: 'EMAIL_CORRECTION_REQUESTED',
          targetType: 'registration',
          targetLabel: '26PCA001',
          previousValue: { email: 'old@campus.edu' },
          newValue: { pending_email: 'new@campus.edu' },
          createdAt: '2026-12-12T05:00:00.000Z',
        },
      ],
    });

    const notifView = renderAdminRoute(
      <AdminNotificationsPage />,
      '/admin/notifications',
      ADMIN_AUTH,
    );
    await waitFor(() => {
      expect(screen.getByText('aarav@campus.edu')).toBeInTheDocument();
    });
    notifView.unmount();

    renderAdminRoute(<AdminAuditPage />, '/admin/audit', ADMIN_AUTH);
    await waitFor(() => {
      expect(screen.getByText('coord@campus.edu')).toBeInTheDocument();
    });
    expect(screen.getByText('26PCA001')).toBeInTheDocument();
  });
});
