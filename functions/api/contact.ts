/**
 * Cloudflare Pages Function for POST /api/contact
 *
 * Configure environment variables in Cloudflare Pages -> Settings -> Environment variables:
 *   Option A (Resend email delivery):
 *     - RESEND_API_KEY
 *     - CONTACT_FROM_EMAIL
 *     - CONTACT_TO_EMAIL
 *   Option B (HTTPS webhook delivery):
 *     - CONTACT_WEBHOOK_URL
 */

interface Env {
  RESEND_API_KEY?: string;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_TO_EMAIL?: string;
  CONTACT_WEBHOOK_URL?: string;
}

const ALLOWED_PROJECT_TYPES = new Set([
  'Software Development',
  'Website Development',
  'AI & Automation',
  'Custom Digital Solutions',
  'Digital Control Inquiry',
  'General Inquiry',
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLength);
}

function isSafeWebhookUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '169.254.169.254' ||
      hostname.endsWith('.local') ||
      /^10\./.test(hostname) ||
      /^192\.168\./.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse(
      { ok: false, code: 'INVALID_JSON', message: 'Invalid request body.' },
      400
    );
  }

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};

  const honeypot = cleanText(body.website, 200);
  const elapsedMs = Number(body.elapsedMs);
  if (honeypot.length > 0 || (Number.isFinite(elapsedMs) && elapsedMs < 1200)) {
    return jsonResponse(
      { ok: false, code: 'SPAM_DETECTED', message: 'Submission could not be accepted.' },
      400
    );
  }

  const name = cleanText(body.name, 120);
  const email = cleanText(body.email, 254);
  const projectType = cleanText(body.projectType, 100);
  const message = cleanText(body.message, 2600);

  const errors: Record<string, string> = {};
  if (name.length < 2 || name.length > 100) {
    errors.name = 'Please enter a name between 2 and 100 characters.';
  }
  if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!ALLOWED_PROJECT_TYPES.has(projectType)) {
    errors.projectType = 'Please select a valid project type.';
  }
  if (message.length < 15 || message.length > 2500) {
    errors.message = 'Please enter a message between 15 and 2,500 characters.';
  }

  if (Object.keys(errors).length > 0) {
    return jsonResponse(
      {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Please correct the highlighted fields and try again.',
        errors,
      },
      400
    );
  }

  const resendApiKey = env.RESEND_API_KEY?.trim() || '';
  const contactFromEmail = env.CONTACT_FROM_EMAIL?.trim() || '';
  const contactToEmail = env.CONTACT_TO_EMAIL?.trim() || '';
  const safeWebhookUrl = env.CONTACT_WEBHOOK_URL?.trim()
    ? isSafeWebhookUrl(env.CONTACT_WEBHOOK_URL.trim())
    : null;

  const hasResend = Boolean(resendApiKey && contactFromEmail && contactToEmail);

  if (!hasResend && !safeWebhookUrl) {
    return jsonResponse(
      {
        ok: false,
        code: 'DELIVERY_NOT_CONFIGURED',
        message:
          'Your inquiry passed validation, but contact delivery is not configured yet. No message was sent.',
      },
      503
    );
  }

  try {
    if (hasResend) {
      const resendResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: contactFromEmail,
          to: [contactToEmail],
          reply_to: email,
          subject: `[EW Digital Labs] ${projectType} — ${name}`,
          text: `Name: ${name}\nEmail: ${email}\nProject Type: ${projectType}\n\n${message}`,
          html: `<div style="font-family:sans-serif;line-height:1.5;"><h2>New EW Digital Labs Inquiry</h2><p><strong>Name:</strong> ${escapeHtml(name)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Project Type:</strong> ${escapeHtml(projectType)}</p><p><strong>Message:</strong></p><pre style="white-space:pre-wrap;font-family:inherit;">${escapeHtml(message)}</pre></div>`,
        }),
      });

      if (!resendResponse.ok) {
        return jsonResponse(
          { ok: false, code: 'DELIVERY_FAILED', message: 'Email delivery failed.' },
          502
        );
      }

      return jsonResponse({
        ok: true,
        message: 'Thank you. Your inquiry has been delivered to EW Digital Labs.',
      });
    }

    if (safeWebhookUrl) {
      const webhookResponse = await fetch(safeWebhookUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'EW Digital Labs Website',
          submittedAt: new Date().toISOString(),
          name,
          email,
          projectType,
          message,
        }),
      });

      if (!webhookResponse.ok) {
        return jsonResponse(
          { ok: false, code: 'DELIVERY_FAILED', message: 'Delivery endpoint error.' },
          502
        );
      }

      return jsonResponse({
        ok: true,
        message: 'Thank you. Your inquiry has been delivered to EW Digital Labs.',
      });
    }
  } catch {
    return jsonResponse(
      { ok: false, code: 'DELIVERY_ERROR', message: 'Unable to deliver inquiry.' },
      502
    );
  }

  return jsonResponse({ ok: false, code: 'DELIVERY_ERROR', message: 'Unable to deliver.' }, 502);
}
