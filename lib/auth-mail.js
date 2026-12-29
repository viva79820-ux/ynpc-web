import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { allowAuthTestCapture, isResendConfigured, localResendMockUrl } from './auth-config.js';

const mailAttempt = new AsyncLocalStorage();
const RESEND_SEND_URL = 'https://api.resend.com/emails';

function resendSendUrl() {
  return localResendMockUrl() || RESEND_SEND_URL;
}

function mailError() {
  return new Error('Verification email send failed');
}

function markAttempt(sent) {
  const store = mailAttempt.getStore();
  if (!store) return;
  store.attempted = true;
  store.sent = sent;
}

export function withMailAttempt(fn) {
  return mailAttempt.run({ attempted: false, sent: false }, fn);
}

export function mailSendFailed() {
  const store = mailAttempt.getStore();
  return Boolean(store?.attempted && !store.sent);
}

export function mailAttempted() {
  return Boolean(mailAttempt.getStore()?.attempted);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

async function captureVerificationEmail({ user, url, token }) {
  const dir = path.join(process.cwd(), '.auth-test');
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${encodeURIComponent(user.email)}.json`);
  await writeFile(file, JSON.stringify({ email: user.email, url, token }));
}

async function sendWithResend({ user, url }) {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.RESEND_FROM || '').trim();
  if (!apiKey || !from) {
    throw mailError();
  }

  const safeUrl = escapeHtml(url);
  let response;
  try {
    response = await fetch(resendSendUrl(), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'ynpc-web/1.0',
      },
      body: JSON.stringify({
        from,
        to: [user.email],
        subject: '영남컴퓨터 이메일 확인',
        text: `아래 링크를 눌러 이메일 확인을 마쳐 주세요.\n${url}`,
        html: `<p>아래 링크를 눌러 이메일 확인을 마쳐 주세요.</p><p><a href="${safeUrl}">${safeUrl}</a></p>`,
      }),
    });
  } catch {
    throw mailError();
  }

  if (!response.ok) {
    throw mailError();
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw mailError();
  }
  if (!payload || typeof payload.id !== 'string' || !payload.id) {
    throw mailError();
  }
}

export async function authMailReachable() {
  if (allowAuthTestCapture()) return true;
  if (!isResendConfigured()) return false;

  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.RESEND_FROM || '').trim();
  try {
    const response = await fetch(resendSendUrl(), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'ynpc-web/1.0',
      },
      body: JSON.stringify({ from, subject: 'probe' }),
    });
    if (response.status >= 500 || response.status === 401 || response.status === 403) return false;
    return true;
  } catch {
    return false;
  }
}

export async function sendVerificationEmail({ user, url, token }) {
  if (allowAuthTestCapture()) {
    try {
      await captureVerificationEmail({ user, url, token });
      markAttempt(true);
      return;
    } catch {
      markAttempt(false);
      throw mailError();
    }
  }

  if (!isResendConfigured()) {
    markAttempt(false);
    throw mailError();
  }

  try {
    await sendWithResend({ user, url });
    markAttempt(true);
  } catch {
    markAttempt(false);
    throw mailError();
  }
}
