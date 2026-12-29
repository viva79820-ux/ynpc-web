import { authUnavailableResponse, isAuthConfigured } from '../../../../lib/auth-config.js';
import { auth } from '../../../../lib/auth.js';
import { toNextJsHandler } from 'better-auth/next-js';

const handler = toNextJsHandler(auth);

export async function GET(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  return handler.GET(request);
}

export async function POST(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  return handler.POST(request);
}
