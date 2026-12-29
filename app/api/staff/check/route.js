import { authUnavailableResponse, isAuthConfigured } from '../../../../lib/auth-config.js';
import { requireStaff } from '../../../../lib/staff-auth.js';

export async function GET(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  const result = await requireStaff(request.headers);
  if (!result.ok) {
    return Response.json({ ok: false }, { status: result.status });
  }
  return Response.json({ ok: true });
}
