import assert from 'node:assert/strict';
import { allowAuthTestCapture, isAuthConfigured } from './auth-config.js';

const keys = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'YNPC_AUTH_TEST_CAPTURE', 'VERCEL'];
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

  process.env.BETTER_AUTH_URL = 'https://ynpc.kr';
  assert.equal(allowAuthTestCapture(), false);

  process.env.BETTER_AUTH_URL = 'http://localhost:3114';
  process.env.VERCEL = '1';
  assert.equal(allowAuthTestCapture(), false);

  console.log('auth-config.check.js passed');
} finally {
  restore();
}
