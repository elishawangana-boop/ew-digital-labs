/**
 * Cloudflare Pages Function for POST /api/waitlist-notify
 * Sends optional email/webhook alerts when someone joins Digital Control early access.
 */

interface Env {
  RESEND_API_KEY?: string;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_TO_EMAIL?: string;
  CONTACT_WEBHOOK_URL?: string;
}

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
    return jsonResponse({ ok: false, code: 'INVALID_JSON' }, 400);
  }

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};

  if (cleanText(body.website, 200).length > 0) {
    return jsonResponse({ ok: false, code: 'SPAM_DETECTED' }, 400);
  }

  const email = cleanText(body.email, 254);
  const name = cleanText(body.name, 100);
  const productId = cleanText(body.productId, 60);

  if (!EMAIL_PATTERN.test(email) || productId !== 'digital-control') {
    return jsonResponse({ ok: false, code: 'VALIDATION_ERROR' }, 400);
  }

  const resendApiKey = env.RESEND_API_KEY?.trim() || '';
  const contactFromEmail = env.CONTACT_FROM_EMAIL?.trim() || '';
  const contactToEmail = env.CONTACT_TO_EMAIL?.trim() || '';
  const safeWebhookUrl = env.CONTACT_WEBHOOK_URL?.trim()
    ? isSafeWebhookUrl(env.CONTACT_WEBHOOK_URL.trim())
    : null;
  const hasResend = Boolean(resendApiKey && contactFromEmail && contactToEmail);

  if (!hasResend && !safeWebhookUrl) {
    return jsonResponse({ ok: false, code: 'DELIVERY_NOT_CONFIGURED' }, 503);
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
          subject: '[EW Digital Labs] New Digital Control Early-Access Signup',
          text: `New waitlist signup for Digital Control\nEmail: ${email}\nName: ${name || 'Not provided'}`,
          html: `<div style="font-family:sans-serif;line-height:1.5;"><h2>New Digital Control Waitlist Signup</h2><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Name:</strong> ${escapeHtml(name || 'Not provided')}</p></div>`,
        }),
      });
      if (!resendResponse.ok) {
        return jsonResponse({ ok: false, code: 'DELIVERY_FAILED' }, 502);
      }
      return jsonResponse({ ok: true });
    }

    if (safeWebhookUrl) {
      const webhookResponse = await fetch(safeWebhookUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'EW Digital Labs Waitlist',
          productId,
          email,
          name,
          submittedAt: new Date().toISOString(),
        }),
      });
      if (!webhookResponse.ok) {
        return jsonResponse({ ok: false, code: 'DELIVERY_FAILED' }, 502);
      }
      return jsonResponse({ ok: true });
    }
  } catch {
    return jsonResponse({ ok: false, code: 'DELIVERY_ERROR' }, 502);
  }

  return jsonResponse({ ok: false, code: 'DELIVERY_ERROR' }, 502);
}
