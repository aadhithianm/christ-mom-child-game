import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../lib/authContext';
import * as registrationApi from '../lib/registrationApi';
import type { StudentProfile } from '../lib/studentApi';
import * as supabaseClientModule from '../lib/supabaseClient';
import { AuthCallbackPage } from './AuthCallbackPage';
import { DashboardPage } from './DashboardPage';

const VERIFIED_PROFILE: StudentProfile = {
  studentId: 'stu-1',
  regNo: '26PCA001',
  fullName: 'Aarav Sharma',
  email: 'aarav@campus.edu',
  maskedEmail: 'aa***@campus.edu',
  isLocked: true,
  emailVerified: true,
  emailVerifiedAt: '2026-12-12T04:00:00.000Z',
  registeredAt: '2026-12-12T03:55:00.000Z',
  eventName: 'Christmas Child 2026',
  registrationOpen: true,
  participantsFrozen: false,
  assignmentsLocked: false,
  revealAtUtc: '2026-12-24T12:30:00.000Z',
  timezone: 'Asia/Kolkata',
  revealActivatedAt: null,
};

function renderWithAuth(ui: React.ReactElement, authValue: AuthContextValue, route = '/dashboard') {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route element={ui} path={route} />
          <Route element={<div>Landing</div>} path="/" />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('Phase 05 student authentication and private dashboard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('blocks private dashboard when unauthenticated and supports non-enumerating sign-in link request', async () => {
    const user = userEvent.setup();
    vi.spyOn(registrationApi, 'requestMagicLinkResend').mockResolvedValue({
      ok: true,
      message: 'If your registration is confirmed, a fresh sign-in link has been sent.',
      resendCooldownSeconds: 60,
    });

    renderWithAuth(<DashboardPage />, {
      status: 'unauthenticated',
      session: null,
      profile: null,
      refreshProfile: () => Promise.resolve(null),
      signOut: () => Promise.resolve(),
    });

    expect(
      screen.getByRole('heading', { name: 'Sign In to View Your Status' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/aarav sharma/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/registered email address/i), 'aarav@campus.edu');
    await user.click(screen.getByRole('button', { name: 'Send sign-in link' }));

    await waitFor(() => {
      expect(screen.getByText(/if your registration is confirmed/i)).toBeInTheDocument();
    });
  });

  it('renders waiting dashboard for authenticated verified student without revealing any assignment data', async () => {
    const user = userEvent.setup();
    const signOutMock = vi.fn().mockResolvedValue(undefined);

    renderWithAuth(<DashboardPage />, {
      status: 'authenticated',
      session: null,
      profile: VERIFIED_PROFILE,
      refreshProfile: () => Promise.resolve(VERIFIED_PROFILE),
      signOut: signOutMock,
    });

    expect(screen.getByRole('heading', { name: 'Welcome, Aarav Sharma' })).toBeInTheDocument();
    expect(screen.getByText('26PCA001')).toBeInTheDocument();
    expect(screen.getByText('aa***@campus.edu')).toBeInTheDocument();
    expect(screen.getByText(/asia\/kolkata/i)).toBeInTheDocument();
    expect(screen.getByText(/countdown is informational only/i)).toBeInTheDocument();
    expect(screen.getByText('Hidden until reveal activation')).toBeInTheDocument();
    expect(screen.queryByText(/rohan deshmukh/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });

  it('exchanges PKCE callback code and confirms verified student profile', async () => {
    window.history.replaceState(null, '', '/?code=pkce-valid-code#/auth/callback');

    const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: null });
    const signOut = vi.fn().mockResolvedValue(undefined);
    const refreshProfile = vi.fn().mockResolvedValue(VERIFIED_PROFILE);

    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseClientModule, 'getSupabaseClient').mockReturnValue({
      auth: {
        exchangeCodeForSession,
        signOut,
      },
    } as unknown as ReturnType<typeof supabaseClientModule.getSupabaseClient>);

    render(
      <AuthContext.Provider
        value={{
          status: 'loading',
          session: null,
          profile: null,
          refreshProfile,
          signOut,
        }}
      >
        <MemoryRouter initialEntries={['/auth/callback']}>
          <Routes>
            <Route element={<AuthCallbackPage />} path="/auth/callback" />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText("You're signed in")).toBeInTheDocument();
    });
    expect(exchangeCodeForSession).toHaveBeenCalledWith('pkce-valid-code');
    expect(refreshProfile).toHaveBeenCalledTimes(1);
    expect(signOut).not.toHaveBeenCalled();
  });

  it('shows expired recovery state when callback hash reports otp_expired', async () => {
    window.history.replaceState(
      null,
      '',
      '/#/auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
    );

    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseClientModule, 'getSupabaseClient').mockReturnValue({
      auth: {},
    } as unknown as ReturnType<typeof supabaseClientModule.getSupabaseClient>);

    render(
      <MemoryRouter initialEntries={['/auth/callback']}>
        <Routes>
          <Route element={<AuthCallbackPage />} path="/auth/callback" />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('This sign-in link has expired')).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: 'Request a fresh link' })).toHaveAttribute(
      'href',
      '/register/status',
    );
  });
});
