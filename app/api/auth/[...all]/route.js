import {
  authMailUnavailableResponse,
  authUnavailableResponse,
  isAuthConfigured,
  isAuthMailReady,
} from '../../../../lib/auth-config.js';
import { auth } from '../../../../lib/auth.js';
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

// Valid signup must not reveal whether the email is new, already used, or mail failed.
function signupAcceptedResponse() {
  return Response.json({
    message: '요청을 처리했습니다. 안내 메일이 도착하면 메일함에서 확인한 뒤 로그인해 주세요.',
  });
}

export async function GET(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  return handler.GET(request);
}

export async function POST(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (isMailAuthPath(request) && !isAuthMailReady()) return authMailUnavailableResponse();
  const response = await handler.POST(request);
  if (isSignUpPath(request) && response.status === 200) return signupAcceptedResponse();
  return response;
}
