import { randomUUID } from 'node:crypto';
import { mkdir, realpath, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const MAX_CASE_PHOTO_BYTES = 5 * 1024 * 1024;

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');
const PHOTO_PATH = /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/;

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

export async function saveInstallationCasePhoto(caseId, bytes, rootDirectory) {
  if (!isUuid(caseId)) throw invalidPhoto('사례 ID가 올바르지 않습니다.');
  const type = detectCasePhotoType(bytes);
  if (!type) throw invalidPhoto('JPG, PNG, WebP 사진만 올릴 수 있습니다.');
  if (bytes.byteLength > MAX_CASE_PHOTO_BYTES) throw invalidPhoto('사진 용량이 너무 큽니다.');

  const root = path.resolve(String(rootDirectory || '').trim());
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

export async function removeInstallationCasePhoto(photoPath, rootDirectory) {
  if (!isCasePhotoPath(photoPath)) return;
  const root = path.resolve(String(rootDirectory || '').trim());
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
