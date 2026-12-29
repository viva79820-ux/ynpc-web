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

export async function GET(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  return handler.GET(request);
}

export async function POST(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (isMailAuthPath(request) && !isAuthMailReady()) return authMailUnavailableResponse();
  return handler.POST(request);
}
