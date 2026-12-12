import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as adminApi from '../../lib/adminApi';
import { AuthContext, type AuthContextValue } from '../../lib/authContext';
import * as supabaseClientModule from '../../lib/supabaseClient';
import { AdminAssignmentsPage } from './AdminAssignmentsPage';

const ADMIN_AUTH: AuthContextValue = {
  status: 'authenticated',
  session: { access_token: 'admin-jwt' } as AuthContextValue['session'],
  profile: null,
  refreshProfile: () => Promise.resolve(null),
  signOut: () => Promise.resolve(),
};

describe('AdminAssignmentsPage lifecycle controls', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('walks through freeze, generate, validate, lock, and audited withdrawal without exposing pairings', async () => {
    const user = userEvent.setup();
    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(adminApi, 'checkIsCurrentUserAdmin').mockResolvedValue(true);

    let currentStatus: adminApi.AdminAssignmentStatus = {
      participantsFrozen: false,
      participantsFrozenAt: null,
      eligibleVerifiedCount: 5,
      minimumRequired: 2,
      assignmentsGenerated: false,
      assignmentsGeneratedAt: null,
      assignmentsValidated: false,
      assignmentsValidatedAt: null,
      assignmentsLocked: false,
      assignmentsLockedAt: null,
      assignmentCount: 0,
      revealActivatedAt: null,
    };

    vi.spyOn(adminApi, 'fetchAdminAssignmentStatus').mockImplementation(() =>
      Promise.resolve({ ...currentStatus }),
    );
    vi.spyOn(adminApi, 'fetchAdminStudents').mockResolvedValue({
      totalCount: 1,
      rows: [
        {
          studentId: 'stu-1',
          regNo: '26PCA001',
          fullName: 'Aarav Sharma',
          isEligible: true,
          registrationId: 'reg-1',
          email: 'aarav@campus.edu',
          pendingEmail: null,
          isLocked: true,
          emailVerified: true,
          registeredAt: '2026-12-12T04:00:00Z',
        },
      ],
    });

    const freezeSpy = vi.spyOn(adminApi, 'freezeAdminParticipants').mockImplementation(() => {
      currentStatus = {
        ...currentStatus,
        participantsFrozen: true,
        participantsFrozenAt: '2026-12-12T06:00:00Z',
      };
      return Promise.resolve({ eligibleVerifiedCount: 5 });
    });

    const generateSpy = vi.spyOn(adminApi, 'generateAdminAssignments').mockImplementation(() => {
      currentStatus = {
        ...currentStatus,
        assignmentsGenerated: true,
        assignmentsGeneratedAt: '2026-12-12T06:01:00Z',
        assignmentCount: 5,
      };
      return Promise.resolve({ assignmentCount: 5 });
    });

    const validateSpy = vi.spyOn(adminApi, 'validateAdminAssignments').mockImplementation(() => {
      currentStatus = {
        ...currentStatus,
        assignmentsValidated: true,
        assignmentsValidatedAt: '2026-12-12T06:02:00Z',
      };
      return Promise.resolve({ assignmentCount: 5 });
    });

    const lockSpy = vi.spyOn(adminApi, 'lockAdminAssignments').mockImplementation(() => {
      currentStatus = {
        ...currentStatus,
        assignmentsLocked: true,
        assignmentsLockedAt: '2026-12-12T06:03:00Z',
      };
      return Promise.resolve({ assignmentCount: 5 });
    });

    const withdrawSpy = vi
      .spyOn(adminApi, 'resolvePostLockWithdrawal')
      .mockResolvedValue({ remainingCount: 4 });

    const { container } = render(
      <AuthContext.Provider value={ADMIN_AUTH}>
        <MemoryRouter initialEntries={['/admin/assignments']}>
          <Routes>
            <Route element={<AdminAssignmentsPage />} path="/admin/assignments" />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Freeze participants' })).toBeInTheDocument();
      },
      { timeout: 4000 },
    );

    await user.click(screen.getByRole('button', { name: 'Freeze participants' }));
    await user.click(screen.getByRole('button', { name: 'Confirm freeze' }));
    await waitFor(() => {
      expect(freezeSpy).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Generate draw' })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Generate draw' }));
    await waitFor(() => {
      expect(generateSpy).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Validate cycle' })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Validate cycle' }));
    await waitFor(() => {
      expect(validateSpy).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Lock assignments' })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Lock assignments' }));
    await user.click(screen.getByRole('button', { name: 'Confirm lock' }));
    await waitFor(() => {
      expect(lockSpy).toHaveBeenCalledTimes(1);
    });

    // Controlled withdrawal panel appears after generation
    await user.selectOptions(screen.getByLabelText(/withdrawing participant/i), 'stu-1');
    await user.type(screen.getByLabelText(/audit reason/i), 'Left semester early');
    await user.click(screen.getByRole('button', { name: /resolve withdrawal/i }));

    await waitFor(() => {
      expect(withdrawSpy).toHaveBeenCalledWith('stu-1', 'Left semester early');
    });

    // Zero Mom-to-child mappings exposed
    expect(container.textContent).not.toMatch(/mom_student_id|child_student_id|mom -> child/i);
  });
});
