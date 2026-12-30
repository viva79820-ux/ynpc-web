import assert from 'node:assert/strict';
import { signupAgeError, signupAuthBody, signupConsentError } from './signup-consent.js';

const policies = {
  terms: { version: 'review-1' },
  privacy: { version: 'review-2' },
};

assert.equal(signupConsentError({}, null), 'unavailable');
assert.equal(signupConsentError({
  agreeTerms: true,
  agreePrivacy: true,
  termsDocVersion: 'review-1',
  privacyDocVersion: 'review-2',
}, null), 'unavailable');

assert.equal(signupConsentError({
  agreeTerms: false,
  agreePrivacy: true,
  termsDocVersion: 'review-1',
  privacyDocVersion: 'review-2',
}, policies), 'consent');
assert.equal(signupConsentError({
  agreeTerms: true,
  agreePrivacy: false,
  termsDocVersion: 'review-1',
  privacyDocVersion: 'review-2',
}, policies), 'consent');
assert.equal(signupConsentError({
  agreeTerms: 'true',
  agreePrivacy: true,
  termsDocVersion: 'review-1',
  privacyDocVersion: 'review-2',
}, policies), 'consent');

assert.equal(signupConsentError({
  agreeTerms: true,
  agreePrivacy: true,
  termsDocVersion: 'review-0',
  privacyDocVersion: 'review-2',
}, policies), 'version');
assert.equal(signupConsentError({
  agreeTerms: true,
  agreePrivacy: true,
  termsDocVersion: 'review-1',
  privacyDocVersion: 'review-1',
}, policies), 'version');

assert.equal(signupConsentError({
  agreeTerms: true,
  agreePrivacy: true,
  termsDocVersion: ' review-1 ',
  privacyDocVersion: 'review-2',
}, policies), '');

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
  agreeTerms: true,
  confirmAge14: true,
  termsDocVersion: 'review-1',
  termsVersion: 'client-should-not-write',
}), {
  name: '검수',
  email: 'a@example.test',
  password: 'password1',
  callbackURL: '/login?verified=1',
});

console.log('signup-consent.check.js passed');
