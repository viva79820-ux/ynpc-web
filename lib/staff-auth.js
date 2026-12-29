import { auth } from './auth.js';

export async function requireStaff(requestHeaders) {
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session?.user) {
    return { ok: false, status: 401 };
  }
  if (!session.user.emailVerified || session.user.role !== 'staff') {
    return { ok: false, status: 403 };
  }
  return { ok: true, status: 200, session };
}
