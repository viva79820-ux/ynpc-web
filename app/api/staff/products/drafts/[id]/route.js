import { authUnavailableResponse, isAuthConfigured } from '../../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../../lib/auth-pool.js';
import { requireStaff } from '../../../../../../lib/staff-auth.js';
import { handleShopProductDraftGet } from '../../../../../../postgres/handle-shop-product-draft-get.js';

export async function GET(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  const { id } = await params;
  const result = await handleShopProductDraftGet({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    id,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}
