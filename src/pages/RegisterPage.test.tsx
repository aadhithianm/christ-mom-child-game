import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as registrationApi from '../lib/registrationApi';
import { RegisterPage } from './RegisterPage';
import { RegistrationStatusPage } from './RegistrationStatusPage';

describe('RegisterPage and RegistrationStatusPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('validates registration number and email client-side before submitting', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(registrationApi, 'submitStudentRegistration');

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route element={<RegisterPage />} path="/register" />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(screen.getByText('Enter your student registration number.')).toBeInTheDocument();
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('submits valid registration, displays locked confirmation, and supports resend cooldown', async () => {
    const user = userEvent.setup();

    vi.spyOn(registrationApi, 'submitStudentRegistration').mockResolvedValue({
      ok: true,
      data: {
        studentName: 'Aarav Sharma',
        regNo: '26PCA001',
        maskedEmail: 'aa***@campus.edu',
        email: 'aarav@campus.edu',
        isLocked: true,
        emailDispatched: true,
        resendCooldownSeconds: 60,
        confirmedAtIso: '2026-12-12T04:00:00.000Z',
      },
    });

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route element={<RegisterPage />} path="/register" />
          <Route element={<RegistrationStatusPage />} path="/register/status" />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/registration number/i), '26pca001');
    await user.type(screen.getByLabelText(/email address/i), 'aarav@campus.edu');
    await user.click(screen.getByRole('button', { name: 'Register' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Aarav Sharma' })).toBeInTheDocument();
    });

    expect(screen.getByText('Registration locked')).toBeInTheDocument();
    expect(screen.getByText('26PCA001')).toBeInTheDocument();
    expect(screen.getByText('aa***@campus.edu')).toBeInTheDocument();
    // Locked registration cannot be edited by student
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Check your email status' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Check Your Email' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /resend link in \d+s/i })).toBeDisabled();
  });

  it('shows non-enumerating error alert when registration is rejected', async () => {
    const user = userEvent.setup();

    vi.spyOn(registrationApi, 'submitStudentRegistration').mockResolvedValue({
      ok: false,
      kind: 'rejected',
      message:
        'Unable to complete registration with the details provided. Please check your registration number and email address, or contact the event administrator.',
    });

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route element={<RegisterPage />} path="/register" />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/registration number/i), '99UNKNOWN');
    await user.type(screen.getByLabelText(/email address/i), 'nobody@campus.edu');
    await user.click(screen.getByRole('button', { name: 'Register' }));

    await waitFor(() => {
      expect(screen.getByText('Registration could not be completed')).toBeInTheDocument();
    });
    expect(screen.getByText(/unable to complete registration/i)).toBeInTheDocument();
  });

  it('handles standalone resend on /register/status without leaking account existence', async () => {
    const user = userEvent.setup();

    vi.spyOn(registrationApi, 'requestMagicLinkResend').mockResolvedValue({
      ok: true,
      message: 'If your registration is confirmed, a fresh sign-in link has been sent.',
      resendCooldownSeconds: 60,
    });

    render(
      <MemoryRouter initialEntries={['/register/status']}>
        <Routes>
          <Route element={<RegistrationStatusPage />} path="/register/status" />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/registered email address/i), 'student@campus.edu');
    await user.click(screen.getByRole('button', { name: 'Send sign-in link' }));

    await waitFor(() => {
      expect(screen.getByText('Verification link requested')).toBeInTheDocument();
    });
    expect(screen.getByText(/if your registration is confirmed/i)).toBeInTheDocument();
  });
});
