import assert from 'node:assert/strict';
import {
  signupAgeError,
  signupAuthBody,
  signupPolicyError,
  signupPolicyRecord,
  withSignupPolicies,
} from './signup-consent.js';

const policies = {
  terms: { version: 'review-1' },
  privacy: { version: 'review-2' },
};

const valid = {
  agreeTerms: true,
  acknowledgePrivacy: true,
  termsDocVersion: 'review-1',
  privacyDocVersion: 'review-2',
};

assert.equal(signupPolicyError(valid, null), 'unavailable');
assert.equal(signupPolicyError(null, policies), 'terms');
assert.equal(signupPolicyError({ ...valid, agreeTerms: false }, policies), 'terms');
assert.equal(signupPolicyError({ ...valid, agreeTerms: 'true' }, policies), 'terms');
assert.equal(signupPolicyError({ ...valid, acknowledgePrivacy: false }, policies), 'privacy');
assert.equal(signupPolicyError({ ...valid, acknowledgePrivacy: 'true' }, policies), 'privacy');
assert.equal(signupPolicyError({ ...valid, acknowledgePrivacy: undefined, agreePrivacy: true }, policies), 'privacy');
assert.equal(signupPolicyError({ ...valid, termsDocVersion: 'review-0' }, policies), 'version');
assert.equal(signupPolicyError({ ...valid, privacyDocVersion: 'review-1' }, policies), 'version');
assert.equal(signupPolicyError({ ...valid, privacyDocVersion: undefined }, policies), 'version');
assert.equal(signupPolicyError({ ...valid, privacyDocVersion: ['review-2'] }, policies), 'version');
assert.equal(signupPolicyError({ ...valid, termsDocVersion: ' review-1 ' }, policies), '');

assert.equal(signupAgeError({}), 'age');
assert.equal(signupAgeError({ confirmAge14: false }), 'age');
assert.equal(signupAgeError({ confirmAge14: 'true' }), 'age');
assert.equal(signupAgeError({ confirmAge14: 1 }), 'age');
assert.equal(signupAgeError({ confirmAge14: 'on' }), 'age');
assert.equal(signupAgeError({ confirmAge14: true }), '');

assert.deepEqual(signupAuthBody({
  name: '검수',
  email: 'a@example.test',
  password: 'password1',
  callbackURL: '/login?verified=1',
  image: 'https://example.test/avatar.png',
  agreeTerms: true,
  acknowledgePrivacy: true,
  confirmAge14: true,
  termsDocVersion: 'review-1',
  termsVersion: 'client-should-not-write',
  privacyAcknowledgedVersion: 'client-should-not-write',
  privacyAgreedAt: 'client-should-not-write',
}), {
  name: '검수',
  email: 'a@example.test',
  password: 'password1',
  callbackURL: '/login?verified=1',
});

assert.equal(signupPolicyRecord(), null);
await withSignupPolicies(policies, async () => {
  await Promise.resolve();
  const record = signupPolicyRecord();
  assert.deepEqual(record, {
    termsVersion: 'review-1',
    termsAgreedAt: record.privacyAcknowledgedAt,
    privacyAcknowledgedVersion: 'review-2',
    privacyAcknowledgedAt: record.privacyAcknowledgedAt,
  });
  assert.ok(record.privacyAcknowledgedAt instanceof Date);
});
assert.equal(signupPolicyRecord(), null);

console.log('signup-consent.check.js passed');
