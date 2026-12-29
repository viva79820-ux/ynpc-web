function present(name) {
  return Boolean(process.env[name] && String(process.env[name]).trim());
}

export function isAuthConfigured() {
  return present('DATABASE_URL') && present('BETTER_AUTH_SECRET') && present('BETTER_AUTH_URL');
}

function isLocalAuthUrl(value) {
  try {
    const host = new URL(value).hostname;
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return false;
  }
}

// Token capture is a local test aid. Production hosts must not write verification files.
export function allowAuthTestCapture() {
  return process.env.YNPC_AUTH_TEST_CAPTURE === '1'
    && isLocalAuthUrl(process.env.BETTER_AUTH_URL || '')
    && !process.env.VERCEL;
}

export function authUnavailableResponse() {
  return Response.json({ message: '인증 설정이 필요합니다.' }, { status: 503 });
}
