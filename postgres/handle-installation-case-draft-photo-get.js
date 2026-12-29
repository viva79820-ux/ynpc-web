/** 직원 초안 사진 읽기. 공개 사진 API와 달리 초안만 직원에게 전달한다. */

import { getInstallationCaseDraft } from './get-installation-case-draft.js';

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

function denied(access) {
  const status = access?.status === 403 ? 403 : 401;
  return json({ ok: false }, status);
}

function badRequest() {
  return json({ ok: false, message: '요청이 올바르지 않습니다.' }, 400);
}

function notFound() {
  return json({ ok: false, message: '시공사례 사진을 찾을 수 없습니다.' }, 404);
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

function queryOn(client) {
  return (sql, params) => client.query(sql, params);
}

export async function handleInstallationCaseDraftPhotoGet({
  requireStaff,
  pool,
  headers,
  readPhoto,
  id,
  index,
} = {}) {
  if (typeof requireStaff !== 'function') {
    return json({ ok: false }, 500);
  }

  let access;
  try {
    access = await requireStaff(headers);
  } catch {
    return json({ ok: false }, 500);
  }
  if (!access?.ok) return denied(access);

  if (!isUuid(id)) return badRequest();
  const photoIndex = parseIndex(index);
  if (photoIndex == null) return badRequest();
  if (typeof readPhoto !== 'function' || !pool || typeof pool.connect !== 'function') {
    return json({ ok: false }, 500);
  }

  let client;
  try {
    client = await pool.connect();
    const draft = await getInstallationCaseDraft(queryOn(client), id);
    const photoPath = draft.photo_paths[photoIndex];
    if (!isPhotoPath(photoPath) || !photoPath.startsWith(id + '/')) return notFound();
    const bytes = photoBytes(await readPhoto(photoPath));
    if (!bytes) return notFound();
    const extension = photoPath.slice(photoPath.lastIndexOf('.') + 1);
    return new Response(bytes, {
      status: 200,
      headers: {
        ...noStore,
        'content-type': contentTypes[extension],
      },
    });
  } catch (error) {
    if (error?.code === 'CASE_DRAFT_INVALID') return badRequest();
    if (error?.code === 'CASE_DRAFT_NOT_FOUND') return notFound();
    return json({ ok: false }, 500);
  } finally {
    if (client) client.release();
  }
}
