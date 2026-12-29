/** 사례 이전 전에 원본 사진이 경로와 맞는지 읽기만 해서 확인한다. */

import { detectCasePhotoType, isCasePhotoPath } from '../lib/installation-case-photo.js';

function photoBytes(value) {
  if (!value) return null;
  if (value instanceof Uint8Array) return value.byteLength ? value : null;
  if (value instanceof ArrayBuffer) return value.byteLength ? new Uint8Array(value) : null;
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
    return value.byteLength ? new Uint8Array(value) : null;
  }
  return null;
}

function pathMatchesCase(photoPath, caseId) {
  return isCasePhotoPath(photoPath) && String(photoPath).startsWith(`${caseId}/`);
}

export async function checkInstallationCaseImportPhotos(rows, readPhoto) {
  if (!Array.isArray(rows)) {
    throw new Error('사례 이전 자료는 배열이어야 합니다.');
  }
  if (typeof readPhoto !== 'function') {
    throw new Error('사진 읽기 함수가 필요합니다.');
  }

  const issues = [];
  const publishedMissing = [];
  let ok = 0;
  let missing = 0;
  let invalidPath = 0;
  let typeMismatch = 0;
  let totalPhotos = 0;

  for (const row of rows) {
    const caseId = String(row?.id || '');
    const status = row?.status || '';
    const paths = Array.isArray(row?.photo_paths) ? row.photo_paths : [];

    for (let index = 0; index < paths.length; index += 1) {
      totalPhotos += 1;
      const photoPath = paths[index];
      const issue = { caseId, status, index, path: photoPath };

      if (!pathMatchesCase(photoPath, caseId)) {
        invalidPath += 1;
        issues.push({ ...issue, kind: 'invalidPath' });
        continue;
      }

      const bytes = photoBytes(await readPhoto(photoPath));
      if (!bytes) {
        missing += 1;
        issues.push({ ...issue, kind: 'missing' });
        if (status === 'published') {
          publishedMissing.push({ caseId, index, path: photoPath });
        }
        continue;
      }

      const extension = String(photoPath).slice(String(photoPath).lastIndexOf('.') + 1);
      const detected = detectCasePhotoType(bytes);
      if (detected !== extension) {
        typeMismatch += 1;
        issues.push({ ...issue, kind: 'typeMismatch', extension, detected });
        continue;
      }

      ok += 1;
    }
  }

  return {
    totalCases: rows.length,
    totalPhotos,
    ok,
    missing,
    invalidPath,
    typeMismatch,
    publishedMissing,
    issues,
  };
}
