/** 읽기 전용 점검을 통과한 사례 사진을 같은 경로로 대상 저장소에 복사한다. */

import { checkInstallationCaseImportPhotos } from './check-installation-case-import-photos.js';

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

function issueKey(caseId, index, photoPath) {
  return `${caseId}\0${index}\0${photoPath}`;
}

function keptPhotoPaths(rows) {
  return rows.map((row) => ({
    caseId: String(row?.id || ''),
    photo_paths: Array.isArray(row?.photo_paths) ? [...row.photo_paths] : [],
  }));
}

export async function copyInstallationCaseImportPhotos(rows, stores) {
  if (!Array.isArray(rows)) {
    throw new Error('사례 이전 자료는 배열이어야 합니다.');
  }

  const readSource = stores?.readSource;
  const readTarget = stores?.readTarget;
  const writeTarget = stores?.writeTarget;
  if (
    typeof readSource !== 'function'
    || typeof readTarget !== 'function'
    || typeof writeTarget !== 'function'
  ) {
    throw new Error('원본 읽기, 대상 읽기, 대상 쓰기 함수가 필요합니다.');
  }

  const check = await checkInstallationCaseImportPhotos(rows, readSource);
  const blocked = new Set(
    check.issues.map((item) => issueKey(item.caseId, item.index, item.path)),
  );

  const copied = [];
  const skipped = [];
  const conflicts = [];
  const failed = [];

  for (const row of rows) {
    const caseId = String(row?.id || '');
    const status = row?.status || '';
    const paths = Array.isArray(row?.photo_paths) ? row.photo_paths : [];

    for (let index = 0; index < paths.length; index += 1) {
      const photoPath = paths[index];
      const item = { caseId, status, index, path: photoPath };
      if (blocked.has(issueKey(caseId, index, photoPath))) continue;

      const sourceBytes = photoBytes(await readSource(photoPath));
      if (!sourceBytes) {
        failed.push({ ...item, kind: 'sourceMissing' });
        continue;
      }

      const targetBytes = photoBytes(await readTarget(photoPath));
      if (targetBytes) {
        if (sameBytes(sourceBytes, targetBytes)) skipped.push(item);
        else conflicts.push(item);
        continue;
      }

      try {
        await writeTarget(photoPath, Uint8Array.from(sourceBytes));
        copied.push(item);
      } catch {
        failed.push({ ...item, kind: 'writeFailed' });
      }
    }
  }

  return {
    check,
    copied,
    skipped,
    conflicts,
    failed,
    notCopied: check.issues,
    photoPaths: keptPhotoPaths(rows),
  };
}
