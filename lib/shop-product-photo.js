import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Local draft limit follows the existing case photo 5MB cap. Blob resize is later work.
export const MAX_SHOP_PHOTO_BYTES = 5 * 1024 * 1024;

const PHOTO_REF = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;
const BLOB_PREFIX = 'shop-products/';
const contentTypes = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

function present(name) {
  return Boolean(process.env[name] && String(process.env[name]).trim());
}

export function isShopPhotoBlobConfigured() {
  return present('BLOB_READ_WRITE_TOKEN') || (present('BLOB_STORE_ID') && present('VERCEL_OIDC_TOKEN'));
}

export function isShopPhotoStorageConfigured() {
  if (isShopPhotoBlobConfigured()) return true;
  return present('YNPC_SHOP_PHOTO_DIR') && !process.env.VERCEL;
}

export function shopPhotoUnavailableResponse() {
  return Response.json({ ok: false, message: '사진 저장소 설정이 필요합니다.' }, { status: 503 });
}

export function detectShopPhotoType(bytes) {
  if (!bytes || bytes.byteLength < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

function isInsideRoot(rootReal, targetReal) {
  const relative = path.relative(rootReal, targetReal);
  if (!relative || path.isAbsolute(relative)) return false;
  return relative.split(path.sep)[0] !== '..';
}

function invalidPhoto(message) {
  const error = new Error(message);
  error.code = 'SHOP_PHOTO_INVALID';
  return error;
}

export function isShopPhotoRef(value) {
  return PHOTO_REF.test(String(value || ''));
}

function blobPathname(photoRef) {
  return `${BLOB_PREFIX}${photoRef}`;
}

function useBlob(rootDirectory, blob) {
  if (blob) return true;
  if (rootDirectory !== undefined) return false;
  return isShopPhotoBlobConfigured();
}

async function blobApi(blob) {
  return blob || import('@vercel/blob');
}

function isBlobNotFound(error, api) {
  return Boolean(api?.BlobNotFoundError && error instanceof api.BlobNotFoundError) || error?.name === 'BlobNotFoundError';
}

async function bytesFromBlobStream(stream) {
  if (!stream) return null;
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return bytes.byteLength ? bytes : null;
}

async function saveLocalShopProductPhoto(bytes, type, rootDirectory) {
  const root = path.resolve(String(rootDirectory || '').trim());
  if (!root) throw new Error('사진 저장 폴더가 없습니다.');

  await mkdir(/* turbopackIgnore: true */ root, { recursive: true });
  const rootReal = await realpath(/* turbopackIgnore: true */ root);
  const photoRef = `${randomUUID()}.${type}`;
  const target = path.resolve(rootReal, photoRef);
  if (!isInsideRoot(rootReal, target) || path.basename(target) !== photoRef) {
    throw new Error('사진 저장 경로가 올바르지 않습니다.');
  }

  await writeFile(/* turbopackIgnore: true */ target, bytes, { flag: 'wx' });
  const writtenReal = await realpath(/* turbopackIgnore: true */ target);
  if (!isInsideRoot(rootReal, writtenReal)) {
    throw new Error('사진 저장 경로가 올바르지 않습니다.');
  }
  return { photoRef };
}

async function localPhotoFile(photoRef, rootDirectory) {
  const root = path.resolve(String(rootDirectory || '').trim());
  if (!root) return null;
  const rootReal = await realpath(/* turbopackIgnore: true */ root);
  const candidate = path.resolve(rootReal, photoRef);
  if (!isInsideRoot(rootReal, candidate) || path.basename(candidate) !== photoRef) return null;
  const fileReal = await realpath(/* turbopackIgnore: true */ candidate);
  if (!isInsideRoot(rootReal, fileReal)) return null;
  const info = await lstat(/* turbopackIgnore: true */ fileReal);
  if (!info.isFile() || info.size <= 0) return null;
  return fileReal;
}

async function saveBlobShopProductPhoto(bytes, type, blob) {
  const api = await blobApi(blob);
  const photoRef = `${randomUUID()}.${type}`;
  const pathname = blobPathname(photoRef);
  const saved = await api.put(pathname, Buffer.from(bytes), {
    access: 'private',
    addRandomSuffix: false,
    contentType: contentTypes[type],
  });
  if (saved?.pathname !== pathname) {
    throw new Error('사진 저장 경로가 올바르지 않습니다.');
  }
  return { photoRef };
}

async function readBlobShopProductPhoto(photoRef, blob) {
  const api = await blobApi(blob);
  const result = await api.get(blobPathname(photoRef), { access: 'private' });
  if (!result || result.statusCode !== 200) return null;
  return bytesFromBlobStream(result.stream);
}

async function blobShopProductPhotoExists(photoRef, blob) {
  const api = await blobApi(blob);
  try {
    const meta = await api.head(blobPathname(photoRef));
    return Boolean(meta && meta.size > 0);
  } catch (error) {
    if (isBlobNotFound(error, api)) return false;
    throw error;
  }
}

export async function saveShopProductPhoto(bytes, rootDirectory, blob) {
  const type = detectShopPhotoType(bytes);
  if (!type) throw invalidPhoto('JPG, PNG, WebP 사진만 올릴 수 있습니다.');
  if (bytes.byteLength > MAX_SHOP_PHOTO_BYTES) throw invalidPhoto('사진 용량이 너무 큽니다.');
  if (useBlob(rootDirectory, blob)) return saveBlobShopProductPhoto(bytes, type, blob);
  return saveLocalShopProductPhoto(bytes, type, rootDirectory ?? process.env.YNPC_SHOP_PHOTO_DIR);
}

export async function readShopProductPhoto(photoRef, rootDirectory, blob) {
  if (!isShopPhotoRef(photoRef)) return null;
  if (useBlob(rootDirectory, blob)) return readBlobShopProductPhoto(photoRef, blob);
  try {
    const fileReal = await localPhotoFile(photoRef, rootDirectory ?? process.env.YNPC_SHOP_PHOTO_DIR);
    if (!fileReal) return null;
    const bytes = await readFile(/* turbopackIgnore: true */ fileReal);
    return bytes.byteLength ? new Uint8Array(bytes) : null;
  } catch {
    return null;
  }
}

export async function shopProductPhotoExists(photoRef, rootDirectory, blob) {
  if (!isShopPhotoRef(photoRef)) return false;
  if (useBlob(rootDirectory, blob)) return blobShopProductPhotoExists(photoRef, blob);
  try {
    return Boolean(await localPhotoFile(photoRef, rootDirectory ?? process.env.YNPC_SHOP_PHOTO_DIR));
  } catch {
    return false;
  }
}
