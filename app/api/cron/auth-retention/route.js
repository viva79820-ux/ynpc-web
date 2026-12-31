import { timingSafeEqual } from 'node:crypto';
import { getAuthPool } from '../../../../lib/auth-pool.js';
import { cleanUpAuthRecords } from '../../../../lib/auth-retention.js';

const noStore = { 'Cache-Control': 'no-store' };

function isAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get('authorization');
  if (!secret?.trim() || !authorization) return false;

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authorization);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function GET(request) {
  if (!isAuthorized(request)) return new Response(null, { status: 401, headers: noStore });

  try {
    const counts = await cleanUpAuthRecords(getAuthPool());
    console.info(counts);
    return Response.json(counts, { headers: noStore });
  } catch {
    console.error('인증 기록 정리 실패');
    return new Response(null, { status: 500, headers: noStore });
  }
}

export function HEAD() {
  return new Response(null, { status: 405, headers: { ...noStore, Allow: 'GET' } });
}
