import { getPublicInstallationCase } from './public-installation-cases.js';

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');
const isPhotoPath = (value) => /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(value || '');
const contentTypes = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const noStore = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

function json(body, status) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
}

function badRequest() {
  return json({ error: '요청이 올바르지 않습니다.' }, 400);
}

function notFound() {
  return json({ error: '시공사례 사진을 찾을 수 없습니다.' }, 404);
}

function serverError() {
  return json({ error: '시공사례 사진을 불러오지 못했습니다.' }, 500);
}

function parseIndex(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value)) return null;
  const index = Number(value);
  return Number.isSafeInteger(index) ? index : null;
}

function photoBytes(value) {
  if (!value) return null;
  if (value instanceof Uint8Array) return value.byteLength ? value : null;
  if (value instanceof ArrayBuffer) return value.byteLength ? new Uint8Array(value) : null;
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
    return value.byteLength ? new Uint8Array(value) : null;
  }
  return null;
}

export async function handlePublicInstallationCasePhoto(query, readPhoto, request, id, index) {
  if (request.method !== 'GET') return badRequest();
  if (!isUuid(id)) return badRequest();
  const photoIndex = parseIndex(index);
  if (photoIndex == null) return badRequest();
  const url = new URL(request.url);
  if ([...url.searchParams.keys()].length) return badRequest();
  try {
    const item = await getPublicInstallationCase(query, id);
    if (!item) return notFound();
    const paths = Array.isArray(item.photo_paths) ? item.photo_paths : [];
    const path = paths[photoIndex];
    if (!isPhotoPath(path) || !path.startsWith(id + '/')) return notFound();
    const bytes = photoBytes(await readPhoto(path));
    if (!bytes) return notFound();
    const extension = path.slice(path.lastIndexOf('.') + 1);
    return new Response(bytes, {
      status: 200,
      headers: {
        ...noStore,
        'content-type': contentTypes[extension],
      },
    });
  } catch {
    return serverError();
  }
}
