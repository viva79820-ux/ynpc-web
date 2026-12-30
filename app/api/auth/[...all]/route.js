import {
  deleteAccountAuthBody,
  deleteAccountCallbackResponse,
  deleteAccountPasswordMissing,
  deleteAccountPasswordResponse,
  deleteAccountSessionResponse,
  deleteAccountUnavailableResponse,
} from '../../../../lib/account-delete.js';
import {
  allowAccountDelete,
  authMailUnavailableResponse,
  authUnavailableResponse,
  isAuthConfigured,
  isAuthMailReady,
} from '../../../../lib/auth-config.js';
import { auth } from '../../../../lib/auth.js';
import {
  findSignupUser,
  readSignupPolicies,
  recordNewSignupConsent,
  signupAgeError,
  signupAgeResponse,
  signupAuthBody,
  signupConsentError,
  signupConsentResponse,
} from '../../../../lib/signup-consent.js';
import { toNextJsHandler } from 'better-auth/next-js';

const handler = toNextJsHandler(auth);

function authPath(request) {
  try {
    return new URL(request.url).pathname.replace(/\/$/, '');
  } catch {
    return '';
  }
}

function isMailAuthPath(request) {
  const path = authPath(request);
  return path.endsWith('/sign-up/email')
    || path.endsWith('/send-verification-email')
    || path.endsWith('/request-password-reset');
}

function isSignUpPath(request) {
  return authPath(request).endsWith('/sign-up/email');
}

function isDeleteUserPath(request) {
  return authPath(request).endsWith('/delete-user');
}

function isDeleteUserCallbackPath(request) {
  return authPath(request).endsWith('/delete-user/callback');
}

// Valid signup must not reveal whether the email is new, already used, or mail failed.
function signupAcceptedResponse() {
  return Response.json({
    message: '요청을 처리했습니다. 안내 메일이 도착하면 메일함에서 확인한 뒤 로그인해 주세요.',
  });
}

export async function GET(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (isDeleteUserCallbackPath(request)) {
    if (!allowAccountDelete()) return deleteAccountUnavailableResponse();
    return deleteAccountCallbackResponse();
  }
  return handler.GET(request);
}

async function readSignupBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function signupAuthRequest(request, body) {
  return new Request(request.url, {
    method: 'POST',
    headers: request.headers,
    body: JSON.stringify(signupAuthBody(body)),
  });
}

function deleteAccountAuthRequest(request, body) {
  return new Request(request.url, {
    method: 'POST',
    headers: request.headers,
    body: JSON.stringify(deleteAccountAuthBody(body)),
  });
}

async function deleteAccountResponse(request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return deleteAccountSessionResponse();

  const body = await readSignupBody(request);
  if (deleteAccountPasswordMissing(body)) return deleteAccountPasswordResponse();

  return handler.POST(deleteAccountAuthRequest(request, body));
}

export async function POST(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (isMailAuthPath(request) && !isAuthMailReady()) return authMailUnavailableResponse();
  if (isDeleteUserPath(request)) {
    if (!allowAccountDelete()) return deleteAccountUnavailableResponse();
    return deleteAccountResponse(request);
  }
  if (!isSignUpPath(request)) return handler.POST(request);

  const policies = await readSignupPolicies();
  if (!policies) return signupConsentResponse('unavailable');

  const body = await readSignupBody(request);
  if (!body || typeof body !== 'object') {
    return handler.POST(signupAuthRequest(request, {}));
  }

  const consentError = signupConsentError(body, policies);
  if (consentError) return signupConsentResponse(consentError);

  const ageError = signupAgeError(body);
  if (ageError) return signupAgeResponse();

  const existing = await findSignupUser(body.email);
  const response = await handler.POST(signupAuthRequest(request, body));
  if (response.status === 200) {
    if (!existing) await recordNewSignupConsent(body.email, policies);
    return signupAcceptedResponse();
  }
  return response;
}
