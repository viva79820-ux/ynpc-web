import { authUnavailableResponse, isAuthConfigured } from '../../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../../lib/auth-pool.js';
import {
  isShopPhotoStorageConfigured,
  shopProductPhotoExists,
} from '../../../../../../lib/shop-product-photo.js';
import { requireStaff } from '../../../../../../lib/staff-auth.js';
import { handleShopProductSaleState } from '../../../../../../postgres/handle-shop-product-sale-state.js';

export async function POST(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  const { id } = await params;
  const result = await handleShopProductSaleState({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    id,
    nextStatus: 'on_sale',
    photoExists: isShopPhotoStorageConfigured() ? shopProductPhotoExists : undefined,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}
