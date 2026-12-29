import { authUnavailableResponse, isAuthConfigured } from '../../../../../lib/auth-config.js';
import { requireStaff } from '../../../../../lib/staff-auth.js';
import {
  detectShopPhotoType,
  isShopPhotoStorageConfigured,
  MAX_SHOP_PHOTO_BYTES,
  saveShopProductPhoto,
  shopPhotoUnavailableResponse,
} from '../../../../../lib/shop-product-photo.js';

export async function POST(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();

  const access = await requireStaff(request.headers);
  if (!access.ok) {
    return Response.json({ ok: false }, { status: access.status });
  }

  if (!isShopPhotoStorageConfigured()) return shopPhotoUnavailableResponse();

  let form;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ ok: false, message: '요청이 올바르지 않습니다.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
    return Response.json({ ok: false, message: '사진 파일이 필요합니다.' }, { status: 400 });
  }
  if (typeof file.size === 'number' && file.size > MAX_SHOP_PHOTO_BYTES) {
    return Response.json({ ok: false, message: '사진 용량이 너무 큽니다.' }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!detectShopPhotoType(bytes)) {
    return Response.json({ ok: false, message: 'JPG, PNG, WebP 사진만 올릴 수 있습니다.' }, { status: 400 });
  }

  try {
    const saved = await saveShopProductPhoto(bytes);
    return Response.json({ ok: true, photoRef: saved.photoRef });
  } catch (error) {
    if (error?.code === 'SHOP_PHOTO_INVALID') {
      return Response.json({ ok: false, message: error.message }, { status: 400 });
    }
    return Response.json({ ok: false }, { status: 500 });
  }
}
