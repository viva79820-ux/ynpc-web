import { authUnavailableResponse, isAuthConfigured } from '../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../lib/auth-pool.js';
import { requireStaff } from '../../../../../lib/staff-auth.js';
import { handleShopProductDraftSave } from '../../../../../postgres/handle-shop-product-draft-save.js';

export async function POST(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ ok: false, message: '요청이 올바르지 않습니다.' }, { status: 400 });
  }

  const result = await handleShopProductDraftSave({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    input,
  });
  return Response.json(result.body, { status: result.status });
}
