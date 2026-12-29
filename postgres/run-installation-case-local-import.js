/** 사진 점검·복사·대상 확인이 끝난 뒤에만 사례 행을 등록한다. */

import { isCasePhotoPath } from '../lib/installation-case-photo.js';
import { checkInstallationCaseImportPhotos } from './check-installation-case-import-photos.js';
import { copyInstallationCaseImportPhotos } from './copy-installation-case-import-photos.js';
import { importInstallationCases } from './import-installation-cases.js';

function photoBytes(value) {
  if (!value) return null;
  if (value instanceof Uint8Array) return value.byteLength ? value : null;
  if (value instanceof ArrayBuffer) return value.byteLength ? new Uint8Array(value) : null;
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
    return value.byteLength ? new Uint8Array(value) : null;
  }
  return null;
}

function sameBytes(left, right) {
  if (!left || !right || left.byteLength !== right.byteLength) return false;
  for (let index = 0; index < left.byteLength; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function pathMatchesCase(photoPath, caseId) {
  return isCasePhotoPath(photoPath) && String(photoPath).startsWith(`${caseId}/`);
}

function collectReasons(copy, targetCheck, targetMismatches) {
  const reasons = [];
  if (copy.check.issues.length) reasons.push('sourcePhoto');
  if (copy.conflicts.length) reasons.push('conflict');
  if (copy.failed.length) reasons.push('saveFailed');
  if (targetCheck.issues.length) reasons.push('targetPhoto');
  if (targetMismatches.length) reasons.push('targetMismatch');
  return reasons;
}

async function compareTargetPhotos(rows, stores) {
  const mismatches = [];
  for (const row of rows) {
    const caseId = String(row?.id || '');
    const paths = Array.isArray(row?.photo_paths) ? row.photo_paths : [];
    for (let index = 0; index < paths.length; index += 1) {
      const photoPath = paths[index];
      if (!pathMatchesCase(photoPath, caseId)) continue;
      const sourceBytes = photoBytes(await stores.readSource(photoPath));
      const targetBytes = photoBytes(await stores.readTarget(photoPath));
      if (!sourceBytes || !targetBytes || !sameBytes(sourceBytes, targetBytes)) {
        mismatches.push({ caseId, index, path: photoPath });
      }
    }
  }
  return mismatches;
}

export async function runInstallationCaseLocalImport(query, rows, stores) {
  if (typeof query !== 'function') {
    throw new Error('DB 실행기가 필요합니다.');
  }
  if (!Array.isArray(rows)) {
    throw new Error('사례 이전 자료는 배열이어야 합니다.');
  }

  const copy = await copyInstallationCaseImportPhotos(rows, stores);
  const targetCheck = await checkInstallationCaseImportPhotos(rows, stores.readTarget);
  const targetMismatches = await compareTargetPhotos(rows, stores);
  const reasons = collectReasons(copy, targetCheck, targetMismatches);

  if (reasons.length) {
    return {
      ok: false,
      imported: false,
      reasons,
      sourceCheck: copy.check,
      copy,
      targetCheck,
      targetMismatches,
      import: null,
    };
  }

  const imported = await importInstallationCases(query, rows);
  return {
    ok: true,
    imported: true,
    reasons: [],
    sourceCheck: copy.check,
    copy,
    targetCheck,
    targetMismatches,
    import: imported,
  };
}
