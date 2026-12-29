import assert from 'node:assert/strict';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { sendResetPassword, sendVerificationEmail, withMailAttempt, mailSendFailed } from './auth-mail.js';

const keys = [
  'BETTER_AUTH_URL',
  'YNPC_AUTH_TEST_CAPTURE',
  'VERCEL',
  'RESEND_API_KEY',
  'RESEND_FROM',
  'YNPC_RESEND_MOCK_URL',
];
const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;
const logs = [];
const original = {
  log: console.log,
  error: console.error,
  warn: console.warn,
  info: console.info,
};

function restore() {
  for (const key of keys) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  globalThis.fetch = originalFetch;
  console.log = original.log;
  console.error = original.error;
  console.warn = original.warn;
  console.info = original.info;
}

function captureLogs() {
  for (const method of ['log', 'error', 'warn', 'info']) {
    console[method] = (...args) => {
      logs.push(args.map((value) => String(value)).join(' '));
    };
  }
}

function assertNoSecrets(text) {
  assert.equal(text.includes('mail-check@example.test'), false);
  assert.equal(text.includes('verify-email?token='), false);
  assert.equal(text.includes('reset-password/'), false);
  assert.equal(text.includes('secret-token-value'), false);
  assert.equal(text.includes('re_test_mock'), false);
}

const sample = {
  user: { email: 'mail-check@example.test' },
  url: 'http://localhost:3114/api/auth/verify-email?token=secret-token-value',
  token: 'secret-token-value',
};

try {
  captureLogs();
  delete process.env.VERCEL;
  delete process.env.YNPC_AUTH_TEST_CAPTURE;
  delete process.env.YNPC_RESEND_MOCK_URL;
  process.env.BETTER_AUTH_URL = 'https://ynpc.kr';
  delete process.env.RESEND_API_KEY;
  delete process.env.RESEND_FROM;

  let missingThrew = false;
  await withMailAttempt(async () => {
    try {
      await sendVerificationEmail(sample);
    } catch (error) {
      missingThrew = true;
      assert.equal(error.message, 'Auth email send failed');
      assertNoSecrets(String(error.stack || error.message));
    }
    assert.equal(mailSendFailed(), true);
  });
  assert.equal(missingThrew, true);

  process.env.RESEND_API_KEY = 're_test_mock';
  process.env.RESEND_FROM = 'noreply@example.test';

  let fetchCalls = 0;
  globalThis.fetch = async (url, init) => {
    fetchCalls += 1;
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.Authorization, 'Bearer re_test_mock');
    assert.equal(init.headers['User-Agent'], 'ynpc-web/1.0');
    const body = JSON.parse(init.body);
    assert.equal(body.from, 'noreply@example.test');
    assert.deepEqual(body.to, ['mail-check@example.test']);
    assert.equal(typeof body.subject, 'string');
    assert.equal(body.text.includes(sample.url), true);
    return new Response(JSON.stringify({ id: 'mock-email-id' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  await withMailAttempt(async () => {
    await sendVerificationEmail(sample);
    assert.equal(mailSendFailed(), false);
  });
  assert.equal(fetchCalls, 1);

  globalThis.fetch = async () => new Response(JSON.stringify({ message: 'invalid' }), {
    status: 403,
    headers: { 'Content-Type': 'application/json' },
  });

  let failedThrew = false;
  await withMailAttempt(async () => {
    try {
      await sendVerificationEmail(sample);
    } catch (error) {
      failedThrew = true;
      assert.equal(error.message, 'Auth email send failed');
      assertNoSecrets(String(error.stack || error.message));
    }
    assert.equal(mailSendFailed(), true);
  });
  assert.equal(failedThrew, true);

  process.env.BETTER_AUTH_URL = 'http://localhost:3114';
  process.env.YNPC_AUTH_TEST_CAPTURE = '1';
  let captureFetch = 0;
  globalThis.fetch = async () => {
    captureFetch += 1;
    throw new Error('capture must not call Resend');
  };
  const captureFile = path.join(process.cwd(), '.auth-test', `${encodeURIComponent(sample.user.email)}.json`);
  await mkdir(path.dirname(captureFile), { recursive: true });
  await sendVerificationEmail(sample);
  const captured = JSON.parse(await readFile(captureFile, 'utf8'));
  assert.equal(captured.email, sample.user.email);
  assert.equal(captured.token, sample.token);
  assert.equal(captureFetch, 0);
  await rm(captureFile, { force: true });

  delete process.env.YNPC_AUTH_TEST_CAPTURE;
  process.env.BETTER_AUTH_URL = 'https://ynpc.kr';
  process.env.RESEND_API_KEY = 're_test_mock';
  process.env.RESEND_FROM = 'noreply@example.test';
  const resetSample = {
    user: { email: 'mail-check@example.test' },
    url: 'http://localhost:3114/api/auth/reset-password/secret-token-value?callbackURL=%2Freset-password',
    token: 'secret-token-value',
  };
  let resetFetch = 0;
  globalThis.fetch = async (url, init) => {
    resetFetch += 1;
    assert.equal(url, 'https://api.resend.com/emails');
    const body = JSON.parse(init.body);
    assert.equal(body.subject.includes('비밀번호'), true);
    assert.equal(body.text.includes(resetSample.url), true);
    return new Response(JSON.stringify({ id: 'mock-reset-id' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  await withMailAttempt(async () => {
    await sendResetPassword(resetSample);
    assert.equal(mailSendFailed(), false);
  });
  assert.equal(resetFetch, 1);

  const joined = logs.join('\n');
  assertNoSecrets(joined);
  original.log('auth-mail.check.js passed');
} finally {
  restore();
}
