import { getAuthPool } from './auth-pool.js';
import { readPolicyDoc } from './policy-docs.js';

function text(value) {
  return String(value ?? '').trim();
}

export async function readSignupPolicies() {
  const terms = await readPolicyDoc('terms');
  const privacy = await readPolicyDoc('privacy');
  if (!terms || !privacy) return null;
  return { terms, privacy };
}

export function signupConsentError(body, policies) {
  if (!policies) return 'unavailable';
  if (body?.agreeTerms !== true || body?.agreePrivacy !== true) return 'consent';
  if (text(body.termsDocVersion) !== policies.terms.version) return 'version';
  if (text(body.privacyDocVersion) !== policies.privacy.version) return 'version';
  return '';
}

export function signupAgeError(body) {
  if (body?.confirmAge14 !== true) return 'age';
  return '';
}

export function signupConsentResponse(reason) {
  if (reason === 'unavailable') {
    return Response.json({ message: '회원가입 약관이 준비되지 않았습니다.' }, { status: 503 });
  }
  if (reason === 'version') {
    return Response.json({
      message: '약관이 변경되었습니다. 페이지를 새로고침한 뒤 다시 동의해 주세요.',
    }, { status: 400 });
  }
  return Response.json({
    message: '이용약관과 개인정보 처리방침에 각각 동의해 주세요.',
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

export async function findSignupUser(email) {
  const normalized = text(email).toLowerCase();
  if (!normalized) return null;
  const result = await getAuthPool().query(
    'select id from "user" where email = $1',
    [normalized],
  );
  return result.rows[0] || null;
}

// Write consent only for a newly created account. Existing rows stay unchanged.
export async function recordNewSignupConsent(email, policies) {
  const normalized = text(email).toLowerCase();
  if (!normalized || !policies) return;
  await getAuthPool().query(
    `update "user"
        set "termsVersion" = $2,
            "termsAgreedAt" = CURRENT_TIMESTAMP,
            "privacyVersion" = $3,
            "privacyAgreedAt" = CURRENT_TIMESTAMP
      where email = $1
        and "termsAgreedAt" is null
        and "privacyAgreedAt" is null`,
    [normalized, policies.terms.version, policies.privacy.version],
  );
}
