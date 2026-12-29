import assert from 'node:assert/strict';
import { allowAccountDelete, allowAuthTestCapture, isAuthConfigured, isAuthMailReady, isResendConfigured, localResendMockUrl } from './auth-config.js';

const keys = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'YNPC_AUTH_TEST_CAPTURE', 'YNPC_RESEND_MOCK_URL', 'VERCEL', 'RESEND_API_KEY', 'RESEND_FROM'];
const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

function restore() {
  for (const key of keys) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

try {
  delete process.env.DATABASE_URL;
  delete process.env.BETTER_AUTH_SECRET;
  delete process.env.BETTER_AUTH_URL;
  assert.equal(isAuthConfigured(), false);

  process.env.DATABASE_URL = 'postgres://local';
  process.env.BETTER_AUTH_SECRET = 'secret';
  process.env.BETTER_AUTH_URL = 'http://localhost:3114';
  assert.equal(isAuthConfigured(), true);

  process.env.YNPC_AUTH_TEST_CAPTURE = '1';
  delete process.env.VERCEL;
  assert.equal(allowAuthTestCapture(), true);
  assert.equal(allowAccountDelete(), true);

  process.env.BETTER_AUTH_URL = 'https://ynpc.kr';
  assert.equal(allowAuthTestCapture(), false);
  assert.equal(allowAccountDelete(), false);

  process.env.BETTER_AUTH_URL = 'http://localhost:3114';
  process.env.VERCEL = '1';
  assert.equal(allowAuthTestCapture(), false);
  assert.equal(allowAccountDelete(), false);

  delete process.env.VERCEL;
  delete process.env.YNPC_AUTH_TEST_CAPTURE;
  assert.equal(allowAccountDelete(), false);
  delete process.env.RESEND_API_KEY;
  delete process.env.RESEND_FROM;
  process.env.BETTER_AUTH_URL = 'https://ynpc.kr';
  assert.equal(isResendConfigured(), false);
  assert.equal(isAuthMailReady(), false);

  process.env.RESEND_API_KEY = 're_test_mock';
  assert.equal(isResendConfigured(), false);
  process.env.RESEND_FROM = 'noreply@example.test';
  assert.equal(isResendConfigured(), true);
  assert.equal(isAuthMailReady(), true);

  process.env.BETTER_AUTH_URL = 'http://localhost:3114';
  process.env.YNPC_RESEND_MOCK_URL = 'http://127.0.0.1:3199/emails';
  assert.equal(localResendMockUrl(), 'http://127.0.0.1:3199/emails');
  process.env.YNPC_RESEND_MOCK_URL = 'https://api.resend.com/emails';
  assert.equal(localResendMockUrl(), '');
  process.env.BETTER_AUTH_URL = 'https://ynpc.kr';
  process.env.YNPC_RESEND_MOCK_URL = 'http://127.0.0.1:3199/emails';
  assert.equal(localResendMockUrl(), '');

  console.log('auth-config.check.js passed');
} finally {
  restore();
}
