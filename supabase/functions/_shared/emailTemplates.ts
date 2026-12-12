export interface TransactionalEmailPayload {
  subject: string;
  text: string;
  html: string;
}

export interface BrandedEmailOptions {
  title: string;
  eyebrow: string;
  heading: string;
  bodyParagraphs: string[];
  ctaLabel: string;
  ctaUrl: string;
  closingNote: string;
  footerNote: string;
  fallbackLabel?: string;
}

export interface ExternalEmailConfig {
  webhookUrl?: string | null;
  resendApiKey?: string | null;
  emailFrom?: string | null;
  fetchFn?: typeof fetch;
}

export interface ExternalEmailDeliveryResult {
  sent: boolean;
  providerMessageId?: string;
  errorMessage?: string;
}

const DEFAULT_RESEND_FROM = 'Christmas Child <onboarding@resend.dev>';
const RESEND_ENDPOINT = 'https://api.resend.com/emails';

/**
 * Escapes HTML special characters for untrusted or dynamic template interpolation.
 */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Renders an email-client-safe HTML layout using the Christmas Child palette
 * (Deep Forest #09251d, Forest #12372a, Antique Gold #d6ad60, Warm Ivory #f8f2e7, Cranberry #8d2638).
 */
export function renderBrandedEmailHtml(options: BrandedEmailOptions): string {
  const paragraphsHtml = options.bodyParagraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#355046;">${escapeHtml(paragraph)}</p>`,
    )
    .join('');

  const escapedUrl = escapeHtml(options.ctaUrl);
  const fallbackHeading = options.fallbackLabel ?? 'Direct private link:';

  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '<meta name="color-scheme" content="light dark" />',
    `<title>${escapeHtml(options.title)}</title>`,
    '</head>',
    '<body style="margin:0;padding:0;background-color:#09251d;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#09251d;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#09251d;padding:32px 16px;">',
    '<tr><td align="center">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#12372a;border:1px solid #d6ad60;border-radius:8px;overflow:hidden;">',
    '<tr>',
    '<td style="padding:24px 28px 18px;border-bottom:1px solid rgba(214,173,96,0.38);text-align:center;">',
    `<p style="margin:0 0 6px;font-family:'Courier New',Courier,monospace;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#d6ad60;">${escapeHtml(options.eyebrow)}</p>`,
    '<h1 style="margin:0;font-family:Georgia,\'Times New Roman\',serif;font-size:26px;font-weight:600;line-height:1.2;color:#f8f2e7;">Christmas Child</h1>',
    '</td>',
    '</tr>',
    '<tr><td style="padding:24px 20px;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8f2e7;border:1px solid #d6ad60;border-radius:6px;">',
    '<tr><td style="padding:28px 26px;">',
    `<h2 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:600;line-height:1.25;color:#09251d;">${escapeHtml(options.heading)}</h2>`,
    paragraphsHtml,
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0;">',
    '<tr>',
    '<td align="center" style="background-color:#8d2638;border:1px solid #d6ad60;border-radius:4px;">',
    `<a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:600;line-height:1.2;color:#f8f2e7;text-decoration:none;">${escapeHtml(options.ctaLabel)}</a>`,
    '</td>',
    '</tr>',
    '</table>',
    `<p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#355046;">${escapeHtml(options.closingNote)}</p>`,
    `<p style="margin:16px 0 6px;font-size:12px;font-weight:600;color:#6a4c14;">${escapeHtml(fallbackHeading)}</p>`,
    `<p style="margin:0;padding:10px 12px;background-color:#ede4d4;border:1px solid rgba(18,55,42,0.2);border-radius:4px;font-family:'Courier New',Courier,monospace;font-size:11px;line-height:1.45;word-break:break-all;color:#09251d;">${escapedUrl}</p>`,
    '</td></tr>',
    '</table>',
    '</td></tr>',
    '<tr>',
    '<td style="padding:0 28px 22px;text-align:center;">',
    `<p style="margin:0;font-size:12px;line-height:1.5;color:#9da99f;">${escapeHtml(options.footerNote)}</p>`,
    '</td>',
    '</tr>',
    '</table>',
    '</td></tr>',
    '</table>',
    '</body>',
    '</html>',
  ].join('');
}

/**
 * Builds the branded official reveal email.
 * Never includes assigned child identity (name or reg no) — only a secure sign-in link.
 */
export function buildBrandedRevealEmail(
  studentName: string,
  secureLink: string,
): TransactionalEmailPayload {
  const safeName = studentName.trim() || 'Student';
  const subject = 'Your Christmas Child is waiting!';

  const text = [
    `Hello ${safeName},`,
    '',
    'The official Christmas Child reveal is now open!',
    'Open the secure link below and sign in to unwrap your gift and discover your assigned Christmas Child:',
    secureLink,
    '',
    'Your Christmas Mom remains a secret until the official gift exchange.',
  ].join('\n');

  const html = renderBrandedEmailHtml({
    title: subject,
    eyebrow: `OFFICIAL REVEAL OPEN — ${safeName}`,
    heading: subject,
    bodyParagraphs: [
      `Hello ${safeName},`,
      'The official Christmas Child bell has rung. Open your private reveal page below and sign in to unwrap your gift and meet the person you are brightening Christmas for.',
    ],
    ctaLabel: 'Open Your Gift & Reveal',
    ctaUrl: secureLink,
    closingNote:
      'Remember: your own Christmas Mom remains a secret until the official exchange. Keep this private link to yourself.',
    footerNote:
      'Sent once upon reveal activation. No assigned student details are ever included in email messages.',
  });

  return { subject, text, html };
}

/**
 * Builds the branded replacement-email verification message requested by an administrator.
 */
export function buildEmailChangeVerificationEmail(params: {
  fullName: string;
  regNo: string;
  newEmail: string;
  verificationUrl: string;
}): TransactionalEmailPayload {
  const safeName = params.fullName.trim() || 'Student';
  const safeRegNo = params.regNo.trim();
  const subject = 'Verify your updated Christmas Child email address';

  const text = [
    `Hello ${safeName} (${safeRegNo}),`,
    '',
    `An administrator recorded a requested email update to ${params.newEmail} for your Christmas Child registration.`,
    'Open the secure verification link below to confirm this new address:',
    params.verificationUrl,
    '',
    'Until confirmed, event notifications remain on your previous verified address.',
  ].join('\n');

  const html = renderBrandedEmailHtml({
    title: subject,
    eyebrow: `EMAIL UPDATE VERIFICATION — ${safeRegNo}`,
    heading: 'Confirm your new event address.',
    bodyParagraphs: [
      `Hello ${safeName},`,
      `An administrator recorded a requested email update to ${params.newEmail} for registration ${safeRegNo}. Confirm via the secure link below to activate it.`,
    ],
    ctaLabel: 'Verify New Email Address',
    ctaUrl: params.verificationUrl,
    closingNote:
      'Until verified, notifications remain on your previous email address. Your registration identity stays preserved.',
    footerNote: 'This verification link expires in 24 hours.',
  });

  return { subject, text, html };
}

async function parseResendError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: unknown; name?: unknown };
    if (typeof data.message === 'string' && data.message.trim()) {
      return `Resend API ${String(response.status)}: ${data.message}`;
    }
  } catch {
    // Fall back to HTTP status when body is not JSON.
  }
  return `Resend API status ${String(response.status)}`;
}

/**
 * Sends a transactional email via EMAIL_SEND_HOOK_URL (if set) or Resend REST API (if RESEND_API_KEY is set).
 * Returns null if neither external transport is configured.
 */
export async function dispatchExternalEmail(
  config: ExternalEmailConfig,
  params: {
    to: string;
    payload: TransactionalEmailPayload;
    hookExtra?: Record<string, unknown>;
  },
): Promise<ExternalEmailDeliveryResult | null> {
  const fetchFn = config.fetchFn ?? fetch;
  const webhookUrl = config.webhookUrl?.trim();

  if (webhookUrl) {
    const res = await fetchFn(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: params.to,
        subject: params.payload.subject,
        text: params.payload.text,
        html: params.payload.html,
        ...params.hookExtra,
      }),
    });
    return {
      sent: res.ok,
      providerMessageId: res.ok ? 'email-send-hook' : undefined,
      errorMessage: res.ok ? undefined : `Hook status ${String(res.status)}`,
    };
  }

  const resendApiKey = config.resendApiKey?.trim();
  if (!resendApiKey) {
    return null;
  }

  const from = config.emailFrom?.trim() || DEFAULT_RESEND_FROM;
  const res = await fetchFn(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.payload.subject,
      text: params.payload.text,
      html: params.payload.html,
    }),
  });

  if (!res.ok) {
    return {
      sent: false,
      errorMessage: await parseResendError(res),
    };
  }

  let messageId = 'resend-api';
  try {
    const data = (await res.json()) as { id?: unknown };
    if (typeof data.id === 'string' && data.id.trim()) {
      messageId = data.id;
    }
  } catch {
    // Non-JSON 2xx response still represents successful acceptance.
  }

  return {
    sent: true,
    providerMessageId: messageId,
  };
}
