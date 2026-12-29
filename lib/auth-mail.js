import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { allowAuthTestCapture, isResendConfigured, localResendMockUrl } from './auth-config.js';

const RESEND_SEND_URL = 'https://api.resend.com/emails';

function resendSendUrl() {
  return localResendMockUrl() || RESEND_SEND_URL;
}

function mailError() {
  return new Error('Auth email send failed');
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

async function captureAuthEmail({ user, url, token }, suffix) {
  const dir = path.join(process.cwd(), '.auth-test');
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${encodeURIComponent(user.email)}${suffix}.json`);
  await writeFile(file, JSON.stringify({ email: user.email, url, token }));
}

async function sendWithResend({ user, url, subject, intro }) {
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
        subject,
        text: `${intro}\n${url}`,
        html: `<p>${escapeHtml(intro)}</p><p><a href="${safeUrl}">${safeUrl}</a></p>`,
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

async function deliverAuthEmail(payload, { suffix, subject, intro }) {
  if (allowAuthTestCapture()) {
    try {
      await captureAuthEmail(payload, suffix);
      return;
    } catch {
      throw mailError();
    }
  }

  if (!isResendConfigured()) {
    throw mailError();
  }

  try {
    await sendWithResend({ ...payload, subject, intro });
  } catch {
    throw mailError();
  }
}

export async function sendVerificationEmail(payload) {
  await deliverAuthEmail(payload, {
    suffix: '',
    subject: '영남컴퓨터 이메일 확인',
    intro: '아래 링크를 눌러 이메일 확인을 마쳐 주세요.',
  });
}

export async function sendResetPassword(payload) {
  await deliverAuthEmail(payload, {
    suffix: '.reset',
    subject: '영남컴퓨터 비밀번호 재설정',
    intro: '아래 링크를 눌러 비밀번호를 다시 설정해 주세요.',
  });
}
