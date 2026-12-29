import { authUnavailableResponse, isAuthConfigured } from '../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../lib/auth-pool.js';
import { requireStaff } from '../../../../lib/staff-auth.js';
import { handleShopProductList } from '../../../../postgres/handle-shop-product-list.js';

export async function GET(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  const result = await handleShopProductList({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}
