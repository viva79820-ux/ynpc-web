import {
  authMailFailedResponse,
  authMailUnavailableResponse,
  authUnavailableResponse,
  isAuthConfigured,
  isAuthMailReady,
} from '../../../../lib/auth-config.js';
import { mailSendFailed, withMailAttempt } from '../../../../lib/auth-mail.js';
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
  if (!isMailAuthPath(request)) return handler.POST(request);

  // Better Auth still returns success when mail sending throws, so map that failure here.
  return withMailAttempt(async () => {
    const response = await handler.POST(request);
    if (mailSendFailed()) return authMailFailedResponse();
    return response;
  });
}
