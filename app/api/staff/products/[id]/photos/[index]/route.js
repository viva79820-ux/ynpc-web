import { authUnavailableResponse, isAuthConfigured } from '../../../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../../../lib/auth-pool.js';
import {
  isShopPhotoStorageConfigured,
  readShopProductPhoto,
  shopPhotoUnavailableResponse,
} from '../../../../../../../lib/shop-product-photo.js';
import { requireStaff } from '../../../../../../../lib/staff-auth.js';
import { handleStaffShopProductPhoto } from '../../../../../../../postgres/handle-shop-product-staff-photo.js';

export async function GET(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (!isShopPhotoStorageConfigured()) return shopPhotoUnavailableResponse();

  const { id, index } = await params;
  return handleStaffShopProductPhoto({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    readPhoto: readShopProductPhoto,
    request,
    id,
    index,
  });
}
