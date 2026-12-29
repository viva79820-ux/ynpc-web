function present(name) {
  return Boolean(process.env[name] && String(process.env[name]).trim());
}

export function isAuthConfigured() {
  return present('DATABASE_URL') && present('BETTER_AUTH_SECRET') && present('BETTER_AUTH_URL');
}

export function isResendConfigured() {
  return present('RESEND_API_KEY') && present('RESEND_FROM');
}

function isLocalAuthUrl(value) {
  try {
    const host = new URL(value).hostname;
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return false;
  }
}

function allowLocalAuthAid() {
  return isLocalAuthUrl(process.env.BETTER_AUTH_URL || '') && !process.env.VERCEL;
}

// Token capture is a local test aid. Production hosts must not write verification files.
export function allowAuthTestCapture() {
  return process.env.YNPC_AUTH_TEST_CAPTURE === '1' && allowLocalAuthAid();
}

// Account deletion stays off unless the local test capture switch is on.
export function allowAccountDelete() {
  return isAuthConfigured() && allowAuthTestCapture();
}

// Local mock Resend URL. Production hosts always use the real Resend API.
export function localResendMockUrl() {
  const mock = String(process.env.YNPC_RESEND_MOCK_URL || '').trim();
  if (!mock || !allowLocalAuthAid()) return '';
  try {
    const url = new URL(mock);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (!isLocalAuthUrl(mock)) return '';
    return mock;
  } catch {
    return '';
  }
}

// Signup, verification resend, and password reset need local capture or Resend.
export function isAuthMailReady() {
  return allowAuthTestCapture() || isResendConfigured();
}

export function authMailUnavailableResponse() {
  return Response.json({ message: '인증 메일 설정이 필요합니다.' }, { status: 503 });
}

export function authUnavailableResponse() {
  return Response.json({ message: '인증 설정이 필요합니다.' }, { status: 503 });
}
