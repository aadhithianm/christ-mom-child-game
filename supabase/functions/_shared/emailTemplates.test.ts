import { describe, expect, it, vi } from 'vitest';
import {
  buildBrandedRevealEmail,
  buildEmailChangeVerificationEmail,
  dispatchExternalEmail,
} from './emailTemplates';

describe('emailTemplates and Resend/hook transport', () => {
  it('builds a branded HTML reveal email while escaping dynamic inputs and excluding child identity', () => {
    const payload = buildBrandedRevealEmail(
      'Ananya <Rao>',
      'https://aadhithianm.github.io/christ-mom-child-game/#/reveal?token=abc&sig=123',
    );

    expect(payload.subject).toBe('Your Christmas Child is waiting!');
    expect(payload.text).toContain('Ananya <Rao>');
    expect(payload.text).toContain(
      'https://aadhithianm.github.io/christ-mom-child-game/#/reveal?token=abc&sig=123',
    );
    expect(payload.html).toContain('Ananya &lt;Rao&gt;');
    expect(payload.html).toContain(
      'https://aadhithianm.github.io/christ-mom-child-game/#/reveal?token=abc&amp;sig=123',
    );
    expect(payload.html).toContain('#09251d');
    expect(payload.html).toContain('#f8f2e7');
    expect(payload.html).toContain('#8d2638');
    expect(payload.html).toContain('Open Your Gift &amp; Reveal');
  });

  it('builds a branded email verification template for admin email corrections', () => {
    const payload = buildEmailChangeVerificationEmail({
      fullName: 'Aarav Sharma',
      regNo: '26PCA001',
      newEmail: 'aarav.new@campus.edu',
      verificationUrl:
        'https://aadhithianm.github.io/christ-mom-child-game/#/auth/callback?email_change_token=deadbeef',
    });

    expect(payload.subject).toBe('Verify your updated Christmas Child email address');
    expect(payload.text).toContain('26PCA001');
    expect(payload.text).toContain('aarav.new@campus.edu');
    expect(payload.html).toContain('Verify New Email Address');
    expect(payload.html).toContain('email_change_token=deadbeef');
  });

  it('returns null when neither hook nor Resend key is configured', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    const result = await dispatchExternalEmail(
      { webhookUrl: '', resendApiKey: '', fetchFn: fetchSpy },
      {
        to: 'student@campus.edu',
        payload: buildBrandedRevealEmail('Student', 'https://example.edu/#/reveal'),
      },
    );

    expect(result).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('dispatches via Resend REST API when RESEND_API_KEY is configured', async () => {
    const fetchSpy = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(JSON.stringify({ id: 're_msg_123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    const payload = buildBrandedRevealEmail('Meera Krishnan', 'https://example.edu/#/reveal');
    const result = await dispatchExternalEmail(
      {
        resendApiKey: 're_test_secret_key',
        emailFrom: 'Christmas Child <no-reply@mail.campus.edu>',
        fetchFn: fetchSpy,
      },
      { to: 'meera@campus.edu', payload },
    );

    expect(result).toEqual({ sent: true, providerMessageId: 're_msg_123' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      Authorization: 'Bearer re_test_secret_key',
      'Content-Type': 'application/json',
    });
    const bodyText = typeof init?.body === 'string' ? init.body : '';
    const sentBody = JSON.parse(bodyText) as {
      from: string;
      to: string[];
      subject: string;
      html: string;
    };
    expect(sentBody.from).toBe('Christmas Child <no-reply@mail.campus.edu>');
    expect(sentBody.to).toEqual(['meera@campus.edu']);
    expect(sentBody.subject).toBe(payload.subject);
    expect(sentBody.html).toContain('Open Your Gift &amp; Reveal');
  });

  it('reports structured Resend API errors cleanly without throwing', async () => {
    const fetchSpy = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(JSON.stringify({ message: 'Domain not verified' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    const result = await dispatchExternalEmail(
      { resendApiKey: 're_test_key', fetchFn: fetchSpy },
      {
        to: 'meera@campus.edu',
        payload: buildBrandedRevealEmail('Meera Krishnan', 'https://example.edu/#/reveal'),
      },
    );

    expect(result).toEqual({
      sent: false,
      errorMessage: 'Resend API 403: Domain not verified',
    });
  });

  it('prefers EMAIL_SEND_HOOK_URL over RESEND_API_KEY when both are provided', async () => {
    const fetchSpy = vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response('ok', { status: 202 })),
    );

    const result = await dispatchExternalEmail(
      {
        webhookUrl: 'https://hooks.campus.edu/mail',
        resendApiKey: 're_test_key',
        fetchFn: fetchSpy,
      },
      {
        to: 'student@campus.edu',
        payload: buildBrandedRevealEmail('Student', 'https://example.edu/#/reveal'),
        hookExtra: { regNo: '26PCA001' },
      },
    );

    expect(result).toEqual({ sent: true, providerMessageId: 'email-send-hook' });
    expect(fetchSpy.mock.calls[0]?.[0]).toBe('https://hooks.campus.edu/mail');
  });
});
