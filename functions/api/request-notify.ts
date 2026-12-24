interface Env {
  RESEND_API_KEY?: string;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_TO_EMAIL?: string;
  CONTACT_WEBHOOK_URL?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
    const h = parsed.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h === '169.254.169.254' ||
      h.endsWith('.local') ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  try {
    const body = (await context.request.json().catch(() => ({}))) as Record<string, unknown>;
    if (cleanText(body.website, 200).length > 0) {
      return Response.json({ ok: false, code: 'SPAM_DETECTED' }, { status: 400 });
    }

    const requestRef = cleanText(body.requestRef, 40);
    const fullName = cleanText(body.fullName, 120);
    const email = cleanText(body.email, 254);
    const budgetRange = cleanText(body.budgetRange, 80);
    const projectCategories = Array.isArray(body.projectCategories)
      ? body.projectCategories.slice(0, 10).map((c) => cleanText(c, 80)).filter(Boolean)
      : [];

    if (!requestRef || fullName.length < 2 || !EMAIL_PATTERN.test(email)) {
      return Response.json({ ok: false, code: 'VALIDATION_ERROR' }, { status: 400 });
    }

    const resendApiKey = context.env.RESEND_API_KEY?.trim() || '';
    const contactFromEmail = context.env.CONTACT_FROM_EMAIL?.trim() || '';
    const contactToEmail = context.env.CONTACT_TO_EMAIL?.trim() || '';
    const webhookUrlRaw = context.env.CONTACT_WEBHOOK_URL?.trim() || '';
    const hasResend = Boolean(resendApiKey && contactFromEmail && contactToEmail);
    const safeWebhookUrl = webhookUrlRaw ? isSafeWebhookUrl(webhookUrlRaw) : null;

    if (!hasResend && !safeWebhookUrl) {
      return Response.json(
        { ok: false, code: 'DELIVERY_NOT_CONFIGURED', message: 'Email alert not configured.' },
        { status: 503 }
      );
    }

    const categoriesLabel = projectCategories.join(', ') || 'Website Development';

    if (hasResend) {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: contactFromEmail,
          to: [contactToEmail],
          reply_to: email,
          subject: `[EW Digital Labs] Website Request ${requestRef} — ${fullName}`,
          text: `Ref: ${requestRef}\nName: ${fullName}\nEmail: ${email}\nCategories: ${categoriesLabel}\nBudget: ${budgetRange || 'Not specified'}`,
          html: `<div style="font-family:sans-serif;color:#111827;"><h2>New Website Request (${escapeHtml(requestRef)})</h2><p><strong>Name:</strong> ${escapeHtml(fullName)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Categories:</strong> ${escapeHtml(categoriesLabel)}</p><p><strong>Budget:</strong> ${escapeHtml(budgetRange || 'Not specified')}</p></div>`,
        }),
      });
      if (!resp.ok) return Response.json({ ok: false, code: 'DELIVERY_FAILED' }, { status: 502 });
      return Response.json({ ok: true });
    }

    const whResp = await fetch(safeWebhookUrl!.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'EW Digital Labs Website Request',
        requestRef,
        fullName,
        email,
        budgetRange,
        projectCategories,
        submittedAt: new Date().toISOString(),
      }),
    });
    if (!whResp.ok) return Response.json({ ok: false, code: 'DELIVERY_FAILED' }, { status: 502 });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false, code: 'DELIVERY_ERROR' }, { status: 502 });
  }
};
