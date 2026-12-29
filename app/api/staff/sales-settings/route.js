import { authUnavailableResponse, isAuthConfigured } from '../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../lib/auth-pool.js';
import { requireStaff } from '../../../../lib/staff-auth.js';
import {
  handleShopSalesSettingsGet,
  handleShopSalesSettingsSave,
} from '../../../../postgres/handle-shop-sales-settings.js';

export async function GET(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  const result = await handleShopSalesSettingsGet({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}

export async function POST(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ ok: false, message: '요청이 올바르지 않습니다.' }, { status: 400 });
  }

  const result = await handleShopSalesSettingsSave({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    input,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}
