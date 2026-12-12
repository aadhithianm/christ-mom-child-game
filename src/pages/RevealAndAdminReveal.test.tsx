import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as adminApi from '../lib/adminApi';
import { AuthContext, type AuthContextValue } from '../lib/authContext';
import * as studentApi from '../lib/studentApi';
import * as supabaseClientModule from '../lib/supabaseClient';
import { RevealPage } from './RevealPage';
import { AdminNotificationsPage } from './admin/AdminNotificationsPage';
import { AdminRevealPage } from './admin/AdminRevealPage';

const STUDENT_AUTH: AuthContextValue = {
  status: 'authenticated',
  session: { access_token: 'stu-jwt' } as AuthContextValue['session'],
  profile: {
    studentId: 'stu-1',
    regNo: '26PCA001',
    fullName: 'Aarav Sharma',
    email: 'aarav@campus.edu',
    maskedEmail: 'aa***@campus.edu',
    isLocked: true,
    emailVerified: true,
    emailVerifiedAt: '2026-12-12T04:00:00Z',
    registeredAt: '2026-12-12T03:55:00Z',
    eventName: 'Christmas Child 2026',
    registrationOpen: false,
    participantsFrozen: true,
    assignmentsLocked: true,
    revealAtUtc: '2026-12-24T12:30:00Z',
    timezone: 'Asia/Kolkata',
    revealActivatedAt: '2026-12-24T12:30:05Z',
  },
  refreshProfile: () => Promise.resolve(null),
  signOut: () => Promise.resolve(),
};

const ADMIN_AUTH: AuthContextValue = {
  status: 'authenticated',
  session: { access_token: 'admin-jwt' } as AuthContextValue['session'],
  profile: null,
  refreshProfile: () => Promise.resolve(null),
  signOut: () => Promise.resolve(),
};

describe('Phase 08 reveal flow, timezone scheduling, and notification retries', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('converts local event date/time in IANA timezone to UTC ISO cleanly', () => {
    expect(adminApi.localDateTimeInTimezoneToUtcIso('2026-12-24', '18:00', 'Asia/Kolkata')).toBe(
      '2026-12-24T12:30:00.000Z',
    );
    expect(adminApi.localDateTimeInTimezoneToUtcIso('2026-12-24', '18:00', 'UTC')).toBe(
      '2026-12-24T18:00:00.000Z',
    );
  });

  it('blocks early reveal when get_my_child returns null', async () => {
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(studentApi, 'fetchMyAssignedChild').mockResolvedValue(null);

    render(
      <AuthContext.Provider value={STUDENT_AUTH}>
        <MemoryRouter initialEntries={['/reveal']}>
          <Routes>
            <Route element={<RevealPage />} path="/reveal" />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Your gift is still wrapped')).toBeInTheDocument();
    });
    expect(screen.queryByText('Rohan Deshmukh')).not.toBeInTheDocument();
  });

  it('displays only authenticated student own assigned child in accessible HTML with static fallback', async () => {
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(studentApi, 'fetchMyAssignedChild').mockResolvedValue({
      childName: 'Meera Krishnan',
      childRegNo: '26PCA014',
      revealActivatedAt: '2026-12-24T12:30:05Z',
      eventName: 'Christmas Child 2026',
      timezone: 'Asia/Kolkata',
    });

    const { container } = render(
      <AuthContext.Provider value={STUDENT_AUTH}>
        <MemoryRouter initialEntries={['/reveal']}>
          <Routes>
            <Route element={<RevealPage />} path="/reveal" />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Meera Krishnan')).toBeInTheDocument();
    });
    expect(screen.getByText('26PCA014')).toBeInTheDocument();
    expect(screen.getByText(/your christmas mom remains secret/i)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/mom_student_id|assigned mom/i);
  });

  it('supports admin schedule save, manual reveal activation, and failed notification retry', async () => {
    const user = userEvent.setup();
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(adminApi, 'checkIsCurrentUserAdmin').mockResolvedValue(true);

    let revealActivatedAt: string | null = null;
    vi.spyOn(adminApi, 'fetchAdminRevealStatus').mockImplementation(() =>
      Promise.resolve({
        eventName: 'Christmas Child 2026',
        assignmentsLocked: true,
        revealAtUtc: '2026-12-24T12:30:00.000Z',
        timezone: 'Asia/Kolkata',
        revealAutoEnabled: true,
        revealActivatedAt,
      }),
    );

    const scheduleSpy = vi.spyOn(adminApi, 'scheduleAdminReveal').mockResolvedValue({
      revealAtUtc: '2026-12-24T12:30:00.000Z',
      timezone: 'Asia/Kolkata',
      revealAutoEnabled: true,
    });
    const activateSpy = vi.spyOn(adminApi, 'activateAdminRevealNow').mockImplementation(() => {
      revealActivatedAt = '2026-12-24T12:30:05.000Z';
      return Promise.resolve({
        alreadyActive: false,
        revealActivatedAt,
        queuedCount: 40,
        delivery: { attempted: 40, sent: 39, failed: 1 },
      });
    });

    const adminReveal = render(
      <AuthContext.Provider value={ADMIN_AUTH}>
        <MemoryRouter initialEntries={['/admin/reveal']}>
          <Routes>
            <Route element={<AdminRevealPage />} path="/admin/reveal" />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save schedule' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Save schedule' }));
    await waitFor(() => {
      expect(scheduleSpy).toHaveBeenCalledTimes(1);
    });

    await user.click(screen.getByRole('button', { name: 'Activate Reveal Now' }));
    await user.click(screen.getByRole('button', { name: 'Confirm irreversible activation' }));
    await waitFor(() => {
      expect(activateSpy).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText(/reveal permanently activated/i)).toBeInTheDocument();
    adminReveal.unmount();

    vi.spyOn(adminApi, 'fetchAdminOverview').mockResolvedValue({
      eventName: 'Christmas Child 2026',
      registrationOpen: false,
      participantsFrozen: true,
      assignmentsGenerated: true,
      assignmentsLocked: true,
      revealAtUtc: '2026-12-24T12:30:00.000Z',
      timezone: 'Asia/Kolkata',
      revealActivatedAt: '2026-12-24T12:30:05.000Z',
      eligibleCount: 40,
      registeredCount: 40,
      verifiedCount: 40,
      pendingVerificationCount: 0,
      notificationsSent: 39,
      notificationsPending: 0,
      notificationsFailed: 1,
    });
    vi.spyOn(adminApi, 'fetchAdminNotifications').mockResolvedValue({
      totalCount: 1,
      rows: [
        {
          id: 'notif-fail-1',
          studentId: 'stu-2',
          regNo: '26PCA002',
          fullName: 'Meera Krishnan',
          notificationType: 'reveal_notification',
          recipientEmail: 'meera@campus.edu',
          deliveryState: 'failed',
          attempts: 1,
          lastError: 'SMTP 421',
          createdAt: '2026-12-24T12:30:05Z',
          sentAt: null,
        },
      ],
    });
    const retrySpy = vi.spyOn(adminApi, 'retryAdminFailedNotifications').mockResolvedValue({
      requeuedCount: 1,
      delivery: { attempted: 1, sent: 1, failed: 0 },
    });

    render(
      <AuthContext.Provider value={ADMIN_AUTH}>
        <MemoryRouter initialEntries={['/admin/notifications']}>
          <Routes>
            <Route element={<AdminNotificationsPage />} path="/admin/notifications" />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Retry all failed' })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Retry all failed' }));
    await waitFor(() => {
      expect(retrySpy).toHaveBeenCalledWith(undefined);
    });
  });
});
