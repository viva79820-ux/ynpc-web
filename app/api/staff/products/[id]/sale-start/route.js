import { authUnavailableResponse, isAuthConfigured } from '../../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../../lib/auth-pool.js';
import { requireStaff } from '../../../../../../lib/staff-auth.js';
import { handleShopProductSaleState } from '../../../../../../postgres/handle-shop-product-sale-state.js';
import {
  createShopProductPhotoExists,
  shopPhotoRoot,
} from '../../../../../../postgres/shop-product-photo-exists.js';

export async function POST(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  const { id } = await params;
  const root = shopPhotoRoot();
  const result = await handleShopProductSaleState({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    id,
    nextStatus: 'on_sale',
    photoExists: root ? createShopProductPhotoExists(root) : undefined,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}
