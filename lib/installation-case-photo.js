import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const MAX_CASE_PHOTO_BYTES = 5 * 1024 * 1024;

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');
const PHOTO_PATH = /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/;
const BLOB_PREFIX = 'installation-cases/';
const contentTypes = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

function present(name) {
  return Boolean(process.env[name] && String(process.env[name]).trim());
}

export function isCasePhotoBlobConfigured() {
  return present('BLOB_READ_WRITE_TOKEN') || (present('BLOB_STORE_ID') && present('VERCEL_OIDC_TOKEN'));
}

export function isCasePhotoStorageConfigured() {
  if (isCasePhotoBlobConfigured()) return true;
  return present('YNPC_CASE_PHOTO_DIR') && !process.env.VERCEL;
}

function isInsideRoot(rootReal, targetReal) {
  const relative = path.relative(rootReal, targetReal);
  if (!relative || path.isAbsolute(relative)) return false;
  return relative.split(path.sep)[0] !== '..';
}

function invalidPhoto(message) {
  const error = new Error(message);
  error.code = 'CASE_PHOTO_INVALID';
  return error;
}

export function detectCasePhotoType(bytes) {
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

export function isCasePhotoPath(value) {
  return PHOTO_PATH.test(String(value || ''));
}

function blobPathname(photoPath) {
  return `${BLOB_PREFIX}${photoPath}`;
}

function useBlob(rootDirectory, blob) {
  if (blob) return true;
  if (rootDirectory !== undefined) return false;
  return isCasePhotoBlobConfigured();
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

function localRoot(rootDirectory) {
  return path.resolve(String(rootDirectory || process.env.YNPC_CASE_PHOTO_DIR || '').trim());
}

async function saveLocalInstallationCasePhoto(caseId, bytes, type, rootDirectory) {
  const root = localRoot(rootDirectory);
  if (!root) throw new Error('사진 저장 폴더가 없습니다.');

  await mkdir(/* turbopackIgnore: true */ root, { recursive: true });
  const rootReal = await realpath(/* turbopackIgnore: true */ root);
  const caseDir = path.resolve(rootReal, caseId);
  if (!isInsideRoot(rootReal, caseDir) || path.basename(caseDir) !== caseId) {
    throw new Error('사진 저장 경로가 올바르지 않습니다.');
  }
  await mkdir(/* turbopackIgnore: true */ caseDir, { recursive: true });
  const caseReal = await realpath(/* turbopackIgnore: true */ caseDir);
  if (!isInsideRoot(rootReal, caseReal)) {
    throw new Error('사진 저장 경로가 올바르지 않습니다.');
  }

  const photoName = `${randomUUID()}.${type}`;
  const photoPath = `${caseId}/${photoName}`;
  const target = path.resolve(caseReal, photoName);
  if (!isInsideRoot(caseReal, target) || path.basename(target) !== photoName) {
    throw new Error('사진 저장 경로가 올바르지 않습니다.');
  }

  await writeFile(/* turbopackIgnore: true */ target, bytes, { flag: 'wx' });
  const writtenReal = await realpath(/* turbopackIgnore: true */ target);
  if (!isInsideRoot(rootReal, writtenReal)) {
    throw new Error('사진 저장 경로가 올바르지 않습니다.');
  }
  return { photoPath };
}

async function localPhotoFile(photoPath, rootDirectory) {
  const root = localRoot(rootDirectory);
  if (!root) return null;
  const rootReal = await realpath(/* turbopackIgnore: true */ root);
  const candidate = path.resolve(rootReal, photoPath);
  if (!isInsideRoot(rootReal, candidate)) return null;
  const fileReal = await realpath(/* turbopackIgnore: true */ candidate);
  if (!isInsideRoot(rootReal, fileReal)) return null;
  const info = await lstat(/* turbopackIgnore: true */ fileReal);
  if (!info.isFile() || info.size <= 0) return null;
  return fileReal;
}

async function saveBlobInstallationCasePhoto(caseId, bytes, type, blob) {
  const api = await blobApi(blob);
  const photoPath = `${caseId}/${randomUUID()}.${type}`;
  const pathname = blobPathname(photoPath);
  const saved = await api.put(pathname, Buffer.from(bytes), {
    access: 'private',
    addRandomSuffix: false,
    contentType: contentTypes[type],
  });
  if (saved?.pathname !== pathname) {
    throw new Error('사진 저장 경로가 올바르지 않습니다.');
  }
  return { photoPath };
}

async function readBlobInstallationCasePhoto(photoPath, blob) {
  const api = await blobApi(blob);
  const result = await api.get(blobPathname(photoPath), { access: 'private' });
  if (!result || result.statusCode !== 200) return null;
  return bytesFromBlobStream(result.stream);
}

async function blobInstallationCasePhotoExists(photoPath, blob) {
  const api = await blobApi(blob);
  try {
    const meta = await api.head(blobPathname(photoPath));
    return Boolean(meta && meta.size > 0);
  } catch (error) {
    if (isBlobNotFound(error, api)) return false;
    throw error;
  }
}

export async function saveInstallationCasePhoto(caseId, bytes, rootDirectory, blob) {
  if (!isUuid(caseId)) throw invalidPhoto('사례 ID가 올바르지 않습니다.');
  const type = detectCasePhotoType(bytes);
  if (!type) throw invalidPhoto('JPG, PNG, WebP 사진만 올릴 수 있습니다.');
  if (bytes.byteLength > MAX_CASE_PHOTO_BYTES) throw invalidPhoto('사진 용량이 너무 큽니다.');
  if (useBlob(rootDirectory, blob)) return saveBlobInstallationCasePhoto(caseId, bytes, type, blob);
  return saveLocalInstallationCasePhoto(caseId, bytes, type, rootDirectory);
}

export async function readInstallationCasePhoto(photoPath, rootDirectory, blob) {
  if (!isCasePhotoPath(photoPath)) return null;
  if (useBlob(rootDirectory, blob)) return readBlobInstallationCasePhoto(photoPath, blob);
  try {
    const fileReal = await localPhotoFile(photoPath, rootDirectory);
    if (!fileReal) return null;
    const bytes = await readFile(/* turbopackIgnore: true */ fileReal);
    return bytes.byteLength ? new Uint8Array(bytes) : null;
  } catch {
    return null;
  }
}

export async function installationCasePhotoExists(photoPath, rootDirectory, blob) {
  if (!isCasePhotoPath(photoPath)) return false;
  if (useBlob(rootDirectory, blob)) return blobInstallationCasePhotoExists(photoPath, blob);
  try {
    return Boolean(await localPhotoFile(photoPath, rootDirectory));
  } catch {
    return false;
  }
}

export async function removeInstallationCasePhoto(photoPath, rootDirectory, blob) {
  if (!isCasePhotoPath(photoPath)) return;
  if (useBlob(rootDirectory, blob)) {
    try {
      const api = await blobApi(blob);
      await api.del(blobPathname(photoPath));
    } catch {
      // The DB must stay without this path even if leftover file cleanup fails.
    }
    return;
  }
  const root = localRoot(rootDirectory);
  if (!root) return;
  try {
    const rootReal = await realpath(/* turbopackIgnore: true */ root);
    const target = path.resolve(rootReal, photoPath);
    if (!isInsideRoot(rootReal, target)) return;
    await unlink(/* turbopackIgnore: true */ target);
  } catch {
    // The DB must stay without this path even if leftover file cleanup fails.
  }
}
