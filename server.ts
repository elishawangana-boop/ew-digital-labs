import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_PROJECT_TYPES = new Set([
  'Software Development',
  'Website Development',
  'AI & Automation',
  'Custom Digital Solutions',
  'Digital Control Inquiry',
  'General Inquiry',
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 5;
const MAX_RATE_LIMIT_KEYS = 2000;

const rateLimitStore = new Map<string, number[]>();

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  if (rateLimitStore.size > MAX_RATE_LIMIT_KEYS) {
    for (const [key, timestamps] of rateLimitStore.entries()) {
      const recent = timestamps.filter((t) => t > windowStart);
      if (recent.length === 0) {
        rateLimitStore.delete(key);
      } else {
        rateLimitStore.set(key, recent);
      }
    }
  }

  const timestamps = (rateLimitStore.get(clientKey) || []).filter(
    (t) => t > windowStart
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitStore.set(clientKey, timestamps);
    return true;
  }

  timestamps.push(now);
  rateLimitStore.set(clientKey, timestamps);
  return false;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeWebhookUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return null;
    }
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

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLength);
}

async function handleContactPost(req: Request, res: Response) {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isRateLimited(clientIp)) {
    res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      message: 'Too many submissions. Please wait a few minutes and try again.',
    });
    return;
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};

  // Spam protection: honeypot trap and impossible-speed submission check
  const honeypot = cleanText((body as Record<string, unknown>).website, 200);
  const elapsedMs = Number((body as Record<string, unknown>).elapsedMs);

  if (honeypot.length > 0 || (Number.isFinite(elapsedMs) && elapsedMs < 1200)) {
    res.status(400).json({
      ok: false,
      code: 'SPAM_DETECTED',
      message: 'Submission could not be accepted. Please try again.',
    });
    return;
  }

  const name = cleanText((body as Record<string, unknown>).name, 120);
  const email = cleanText((body as Record<string, unknown>).email, 254);
  const projectType = cleanText((body as Record<string, unknown>).projectType, 100);
  const message = cleanText((body as Record<string, unknown>).message, 2600);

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
    res.status(400).json({
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Please correct the highlighted fields and try again.',
      errors,
    });
    return;
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';
  const contactFromEmail = process.env.CONTACT_FROM_EMAIL?.trim() || '';
  const contactToEmail = process.env.CONTACT_TO_EMAIL?.trim() || '';
  const webhookUrlRaw = process.env.CONTACT_WEBHOOK_URL?.trim() || '';

  const hasResend = Boolean(resendApiKey && contactFromEmail && contactToEmail);
  const safeWebhookUrl = webhookUrlRaw ? isSafeWebhookUrl(webhookUrlRaw) : null;

  // Never pretend delivery succeeded when no backend delivery provider is configured
  if (!hasResend && !safeWebhookUrl) {
    res.status(503).json({
      ok: false,
      code: 'DELIVERY_NOT_CONFIGURED',
      message:
        'Your inquiry passed validation, but contact delivery is not configured on the server yet. No message was sent. Configure RESEND_API_KEY (with CONTACT_FROM_EMAIL and CONTACT_TO_EMAIL) or CONTACT_WEBHOOK_URL to enable delivery.',
    });
    return;
  }

  try {
    if (hasResend) {
      const htmlBody = `
        <div style="font-family: sans-serif; color: #111827; line-height: 1.5;">
          <h2>New EW Digital Labs Inquiry</h2>
          <p><strong>Name:</strong> ${escapeHtml(name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          <p><strong>Project Type:</strong> ${escapeHtml(projectType)}</p>
          <p><strong>Message:</strong></p>
          <pre style="white-space: pre-wrap; font-family: inherit;">${escapeHtml(message)}</pre>
        </div>
      `;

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
          html: htmlBody,
        }),
      });

      if (!resendResponse.ok) {
        res.status(502).json({
          ok: false,
          code: 'DELIVERY_FAILED',
          message:
            'The email delivery service rejected this request. Please verify server mail configuration.',
        });
        return;
      }

      res.status(200).json({
        ok: true,
        message: 'Thank you. Your inquiry has been delivered to EW Digital Labs.',
      });
      return;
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
        res.status(502).json({
          ok: false,
          code: 'DELIVERY_FAILED',
          message:
            'The configured delivery endpoint could not accept this inquiry. Please try again later.',
        });
        return;
      }

      res.status(200).json({
        ok: true,
        message: 'Thank you. Your inquiry has been delivered to EW Digital Labs.',
      });
    }
  } catch {
    res.status(502).json({
      ok: false,
      code: 'DELIVERY_ERROR',
      message: 'An error occurred while delivering your inquiry. Please try again later.',
    });
  }
}

async function handleWaitlistNotifyPost(req: Request, res: Response) {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isRateLimited(`wl:${clientIp}`)) {
    res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a few minutes and try again.',
    });
    return;
  }

  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  if (cleanText(body.website, 200).length > 0) {
    res.status(400).json({ ok: false, code: 'SPAM_DETECTED', message: 'Rejected.' });
    return;
  }

  const email = cleanText(body.email, 254);
  const name = cleanText(body.name, 100);
  const productId = cleanText(body.productId, 60);

  if (!EMAIL_PATTERN.test(email) || productId !== 'digital-control') {
    res.status(400).json({ ok: false, code: 'VALIDATION_ERROR', message: 'Invalid waitlist payload.' });
    return;
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';
  const contactFromEmail = process.env.CONTACT_FROM_EMAIL?.trim() || '';
  const contactToEmail = process.env.CONTACT_TO_EMAIL?.trim() || '';
  const webhookUrlRaw = process.env.CONTACT_WEBHOOK_URL?.trim() || '';
  const hasResend = Boolean(resendApiKey && contactFromEmail && contactToEmail);
  const safeWebhookUrl = webhookUrlRaw ? isSafeWebhookUrl(webhookUrlRaw) : null;

  if (!hasResend && !safeWebhookUrl) {
    res.status(503).json({ ok: false, code: 'DELIVERY_NOT_CONFIGURED', message: 'Email alert not configured.' });
    return;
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
          subject: `[EW Digital Labs] New Digital Control Early-Access Signup`,
          text: `New waitlist signup for Digital Control\nEmail: ${email}\nName: ${name || 'Not provided'}`,
          html: `<div style="font-family:sans-serif;color:#111827;"><h2>New Digital Control Waitlist Signup</h2><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Name:</strong> ${escapeHtml(name || 'Not provided')}</p></div>`,
        }),
      });
      if (!resendResponse.ok) {
        res.status(502).json({ ok: false, code: 'DELIVERY_FAILED', message: 'Email alert failed.' });
        return;
      }
      res.status(200).json({ ok: true });
      return;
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
        res.status(502).json({ ok: false, code: 'DELIVERY_FAILED', message: 'Webhook failed.' });
        return;
      }
      res.status(200).json({ ok: true });
    }
  } catch {
    res.status(502).json({ ok: false, code: 'DELIVERY_ERROR', message: 'Unable to send alert.' });
  }
}

async function handleRequestNotifyPost(req: Request, res: Response) {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isRateLimited(`req:${clientIp}`)) {
    res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a few minutes and try again.',
    });
    return;
  }

  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  if (cleanText(body.website, 200).length > 0) {
    res.status(400).json({ ok: false, code: 'SPAM_DETECTED', message: 'Rejected.' });
    return;
  }

  const requestRef = cleanText(body.requestRef, 40);
  const fullName = cleanText(body.fullName, 120);
  const email = cleanText(body.email, 254);
  const budgetRange = cleanText(body.budgetRange, 80);
  const projectCategories = Array.isArray(body.projectCategories)
    ? body.projectCategories.slice(0, 10).map((c) => cleanText(c, 80)).filter(Boolean)
    : [];

  if (!requestRef || fullName.length < 2 || !EMAIL_PATTERN.test(email)) {
    res.status(400).json({ ok: false, code: 'VALIDATION_ERROR', message: 'Invalid website request alert payload.' });
    return;
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';
  const contactFromEmail = process.env.CONTACT_FROM_EMAIL?.trim() || '';
  const contactToEmail = process.env.CONTACT_TO_EMAIL?.trim() || '';
  const webhookUrlRaw = process.env.CONTACT_WEBHOOK_URL?.trim() || '';
  const hasResend = Boolean(resendApiKey && contactFromEmail && contactToEmail);
  const safeWebhookUrl = webhookUrlRaw ? isSafeWebhookUrl(webhookUrlRaw) : null;

  if (!hasResend && !safeWebhookUrl) {
    res.status(503).json({ ok: false, code: 'DELIVERY_NOT_CONFIGURED', message: 'Email alert not configured.' });
    return;
  }

  const categoriesLabel = projectCategories.join(', ') || 'Website Development';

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
          subject: `[EW Digital Labs] Website Request ${requestRef} — ${fullName}`,
          text: `Ref: ${requestRef}\nName: ${fullName}\nEmail: ${email}\nCategories: ${categoriesLabel}\nBudget: ${budgetRange || 'Not specified'}`,
          html: `<div style="font-family:sans-serif;color:#111827;"><h2>New Website Request (${escapeHtml(requestRef)})</h2><p><strong>Name:</strong> ${escapeHtml(fullName)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Categories:</strong> ${escapeHtml(categoriesLabel)}</p><p><strong>Budget:</strong> ${escapeHtml(budgetRange || 'Not specified')}</p></div>`,
        }),
      });
      if (!resendResponse.ok) {
        res.status(502).json({ ok: false, code: 'DELIVERY_FAILED', message: 'Email alert failed.' });
        return;
      }
      res.status(200).json({ ok: true });
      return;
    }

    if (safeWebhookUrl) {
      const webhookResponse = await fetch(safeWebhookUrl.toString(), {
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
      if (!webhookResponse.ok) {
        res.status(502).json({ ok: false, code: 'DELIVERY_FAILED', message: 'Webhook failed.' });
        return;
      }
      res.status(200).json({ ok: true });
    }
  } catch {
    res.status(502).json({ ok: false, code: 'DELIVERY_ERROR', message: 'Unable to send alert.' });
  }
}

async function handleConsultationNotifyPost(req: Request, res: Response) {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isRateLimited(`con:${clientIp}`)) {
    res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a few minutes and try again.',
    });
    return;
  }

  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  if (cleanText(body.website, 200).length > 0) {
    res.status(400).json({ ok: false, code: 'SPAM_DETECTED', message: 'Rejected.' });
    return;
  }

  const refCode = cleanText(body.refCode, 40);
  const clientName = cleanText(body.clientName, 120);
  const clientEmail = cleanText(body.clientEmail, 254);
  const preferredDate = cleanText(body.preferredDate, 20);
  const preferredTime = cleanText(body.preferredTime, 20);
  const timezone = cleanText(body.timezone, 60) || 'Africa/Nairobi';
  const format = cleanText(body.format, 20) === 'phone' ? 'phone' : 'online';

  if (!refCode || clientName.length < 2 || !EMAIL_PATTERN.test(clientEmail) || !preferredDate) {
    res.status(400).json({ ok: false, code: 'VALIDATION_ERROR', message: 'Invalid consultation alert payload.' });
    return;
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';
  const contactFromEmail = process.env.CONTACT_FROM_EMAIL?.trim() || '';
  const contactToEmail = process.env.CONTACT_TO_EMAIL?.trim() || '';
  const webhookUrlRaw = process.env.CONTACT_WEBHOOK_URL?.trim() || '';
  const hasResend = Boolean(resendApiKey && contactFromEmail && contactToEmail);
  const safeWebhookUrl = webhookUrlRaw ? isSafeWebhookUrl(webhookUrlRaw) : null;

  if (!hasResend && !safeWebhookUrl) {
    res.status(503).json({ ok: false, code: 'DELIVERY_NOT_CONFIGURED', message: 'Email alert not configured.' });
    return;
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
          reply_to: clientEmail,
          subject: `[EW Digital Labs] Consultation Request ${refCode} — ${clientName}`,
          text: `Ref: ${refCode}\nName: ${clientName}\nEmail: ${clientEmail}\nPreferred: ${preferredDate} ${preferredTime} (${timezone})\nFormat: ${format}`,
          html: `<div style="font-family:sans-serif;color:#111827;"><h2>New Consultation Request (${escapeHtml(refCode)})</h2><p><strong>Name:</strong> ${escapeHtml(clientName)}</p><p><strong>Email:</strong> ${escapeHtml(clientEmail)}</p><p><strong>Preferred:</strong> ${escapeHtml(preferredDate)} ${escapeHtml(preferredTime)} (${escapeHtml(timezone)})</p><p><strong>Format:</strong> ${escapeHtml(format)}</p></div>`,
        }),
      });
      if (!resendResponse.ok) {
        res.status(502).json({ ok: false, code: 'DELIVERY_FAILED', message: 'Email alert failed.' });
        return;
      }
      res.status(200).json({ ok: true });
      return;
    }

    if (safeWebhookUrl) {
      const webhookResponse = await fetch(safeWebhookUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'EW Digital Labs Consultation',
          refCode,
          clientName,
          clientEmail,
          preferredDate,
          preferredTime,
          timezone,
          format,
          submittedAt: new Date().toISOString(),
        }),
      });
      if (!webhookResponse.ok) {
        res.status(502).json({ ok: false, code: 'DELIVERY_FAILED', message: 'Webhook failed.' });
        return;
      }
      res.status(200).json({ ok: true });
    }
  } catch {
    res.status(502).json({ ok: false, code: 'DELIVERY_ERROR', message: 'Unable to send alert.' });
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '16kb' }));

  app.post('/api/contact', handleContactPost);
  app.post('/api/waitlist-notify', handleWaitlistNotifyPost);
  app.post('/api/request-notify', handleRequestNotifyPost);
  app.post('/api/consultation-notify', handleConsultationNotifyPost);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');

    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req, res) => {
        res.sendFile(indexHtml);
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EW Digital Labs server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
