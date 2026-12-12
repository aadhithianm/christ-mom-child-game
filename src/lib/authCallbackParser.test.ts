import { describe, expect, it } from 'vitest';
import { parseAuthCallbackParams } from './authCallbackParser';
import { computeInformationalCountdown } from './studentApi';

describe('parseAuthCallbackParams', () => {
  it('extracts PKCE code from search or HashRouter query', () => {
    expect(parseAuthCallbackParams('?code=abc-123', '#/auth/callback')).toEqual({
      kind: 'pkce_code',
      code: 'abc-123',
    });

    expect(parseAuthCallbackParams('', '#/auth/callback?code=hash-code-99')).toEqual({
      kind: 'pkce_code',
      code: 'hash-code-99',
    });
  });

  it('extracts OTP token_hash and type', () => {
    expect(
      parseAuthCallbackParams('', '#/auth/callback?token_hash=tok-999&type=magiclink'),
    ).toEqual({
      kind: 'otp_token_hash',
      tokenHash: 'tok-999',
      otpType: 'magiclink',
    });
  });

  it('extracts implicit access_token and refresh_token from nested hash fragment', () => {
    expect(
      parseAuthCallbackParams('', '#/auth/callback#access_token=at-1&refresh_token=rt-2'),
    ).toEqual({
      kind: 'implicit_tokens',
      accessToken: 'at-1',
      refreshToken: 'rt-2',
    });
  });

  it('detects expired vs generic callback errors', () => {
    expect(
      parseAuthCallbackParams(
        '',
        '#/auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
      ),
    ).toEqual({
      kind: 'error',
      errorCode: 'otp_expired',
      description: 'Email link is invalid or has expired',
      isExpired: true,
    });

    expect(
      parseAuthCallbackParams('?error=server_error&error_description=Bad+request', ''),
    ).toEqual({
      kind: 'error',
      errorCode: 'server_error',
      description: 'Bad request',
      isExpired: false,
    });
  });

  it('returns none when no callback parameters are present', () => {
    expect(parseAuthCallbackParams('', '#/auth/callback')).toEqual({ kind: 'none' });
  });
});

describe('computeInformationalCountdown', () => {
  it('computes zero-padded days, hours, and minutes from UTC target', () => {
    const now = Date.parse('2026-12-20T12:00:00.000Z');
    const target = '2026-12-22T15:35:00.000Z';

    expect(computeInformationalCountdown(target, now)).toEqual({
      days: '02',
      hours: '03',
      minutes: '35',
      hasTarget: true,
      targetReached: false,
    });
  });

  it('returns zeroes once target time passes and dashes when unset', () => {
    const now = Date.parse('2026-12-23T00:00:00.000Z');
    expect(computeInformationalCountdown('2026-12-22T15:35:00.000Z', now)).toEqual({
      days: '00',
      hours: '00',
      minutes: '00',
      hasTarget: true,
      targetReached: true,
    });

    expect(computeInformationalCountdown(null, now)).toEqual({
      days: '--',
      hours: '--',
      minutes: '--',
      hasTarget: false,
      targetReached: false,
    });
  });
});
