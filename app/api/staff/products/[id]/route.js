import { authUnavailableResponse, isAuthConfigured } from '../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../lib/auth-pool.js';
import { requireStaff } from '../../../../../lib/staff-auth.js';
import { handleShopProductEdit } from '../../../../../postgres/handle-shop-product-edit.js';
import { handleShopProductGet } from '../../../../../postgres/handle-shop-product-get.js';
import {
  createShopProductPhotoExists,
  shopPhotoRoot,
} from '../../../../../postgres/shop-product-photo-exists.js';

export async function GET(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  const { id } = await params;
  const result = await handleShopProductGet({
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

export async function POST(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ ok: false, message: '요청이 올바르지 않습니다.' }, { status: 400 });
  }

  const { id } = await params;
  const root = shopPhotoRoot();
  const result = await handleShopProductEdit({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    id,
    input,
    photoExists: root ? createShopProductPhotoExists(root) : undefined,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}
