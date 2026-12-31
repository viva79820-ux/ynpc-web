import { AsyncLocalStorage } from 'node:async_hooks';
import { readPolicyDoc } from './policy-docs.js';

const signupPolicyVersions = new AsyncLocalStorage();

export async function readSignupPolicies() {
  const terms = await readPolicyDoc('terms');
  const privacy = await readPolicyDoc('privacy');
  if (!terms || !privacy) return null;
  return { terms, privacy };
}

export function signupPolicyError(body, policies) {
  if (!policies) return 'unavailable';
  if (body?.agreeTerms !== true) return 'terms';
  if (body?.acknowledgePrivacy !== true) return 'privacy';
  if (!matchesVersion(body.termsDocVersion, policies.terms.version)) return 'version';
  if (!matchesVersion(body.privacyDocVersion, policies.privacy.version)) return 'version';
  return '';
}

function matchesVersion(requested, current) {
  return typeof requested === 'string' && requested.trim() === current;
}

export function signupAgeError(body) {
  if (body?.confirmAge14 !== true) return 'age';
  return '';
}

export function signupPolicyResponse(reason) {
  if (reason === 'unavailable') {
    return Response.json({ message: '이용약관과 개인정보 처리방침이 준비되지 않았습니다.' }, { status: 503 });
  }
  if (reason === 'version') {
    return Response.json({
      message: '가입 문서가 변경되었습니다. 새로고침한 뒤 이용약관에 동의하고 개인정보 처리방침을 확인해 주세요.',
    }, { status: 400 });
  }
  return Response.json({
    message: reason === 'terms'
      ? '이용약관에 동의해 주세요.'
      : '개인정보 처리방침의 내용을 확인해 주세요.',
  }, { status: 400 });
}

export function signupAgeResponse() {
  return Response.json({
    message: '만 14세 이상임을 확인해 주세요.',
  }, { status: 400 });
}

export function signupAuthBody(body) {
  const next = {
    name: body?.name,
    email: body?.email,
    password: body?.password,
  };
  if (body?.callbackURL !== undefined) next.callbackURL = body.callbackURL;
  if (body?.image !== undefined) next.image = body.image;
  if (body?.rememberMe !== undefined) next.rememberMe = body.rememberMe;
  return next;
}

export function withSignupPolicies(policies, createSignup) {
  return signupPolicyVersions.run({
    termsVersion: policies.terms.version,
    privacyAcknowledgedVersion: policies.privacy.version,
  }, createSignup);
}

export function signupPolicyRecord() {
  const versions = signupPolicyVersions.getStore();
  if (!versions) return null;
  const now = new Date();
  return { ...versions, termsAgreedAt: now, privacyAcknowledgedAt: now };
}
