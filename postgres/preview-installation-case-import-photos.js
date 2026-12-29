/** 사례 이전 전에 원본·대상 사진을 읽기만 해서 복사 예정과 문제를 구분한다. */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isCasePhotoPath } from '../lib/installation-case-photo.js';
import { checkInstallationCaseImportPhotos } from './check-installation-case-import-photos.js';
import { createReadPhoto } from './read-installation-case-photo.js';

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

function issueKey(caseId, index, photoPath) {
  return `${caseId}\0${index}\0${photoPath}`;
}

const KIND_LABEL = {
  toCopy: '복사 예정',
  identical: '대상 동일',
  conflict: '경로 충돌',
  missing: '원본 누락',
  invalidPath: '경로 오류',
  typeMismatch: '형식 오류',
};

const PROBLEM_KINDS = new Set(['conflict', 'missing', 'invalidPath', 'typeMismatch']);

export async function previewInstallationCaseImportPhotos(rows, stores) {
  if (!Array.isArray(rows)) {
    throw new Error('사례 이전 자료는 배열이어야 합니다.');
  }

  const readSource = stores?.readSource;
  const readTarget = stores?.readTarget;
  if (typeof readSource !== 'function' || typeof readTarget !== 'function') {
    throw new Error('원본 읽기와 대상 읽기 함수가 필요합니다.');
  }

  const check = await checkInstallationCaseImportPhotos(rows, readSource);
  const blocked = new Map(
    check.issues.map((item) => [issueKey(item.caseId, item.index, item.path), item.kind]),
  );

  const toCopy = [];
  const identical = [];
  const conflicts = [];
  const missing = [];
  const pathOrType = [];
  const publishedProblems = [];

  for (const row of rows) {
    const caseId = String(row?.id || '');
    const status = row?.status || '';
    const paths = Array.isArray(row?.photo_paths) ? row.photo_paths : [];

    for (let index = 0; index < paths.length; index += 1) {
      const photoPath = paths[index];
      const item = { caseId, path: photoPath };
      const blockedKind = blocked.get(issueKey(caseId, index, photoPath));

      if (blockedKind === 'invalidPath' || blockedKind === 'typeMismatch') {
        const problem = { ...item, kind: blockedKind };
        pathOrType.push(problem);
        if (status === 'published') publishedProblems.push(problem);
        continue;
      }

      if (blockedKind === 'missing') {
        const problem = { ...item, kind: 'missing' };
        missing.push(problem);
        if (status === 'published') publishedProblems.push(problem);
        continue;
      }

      const sourceBytes = photoBytes(await readSource(photoPath));
      if (!sourceBytes) {
        const problem = { ...item, kind: 'missing' };
        missing.push(problem);
        if (status === 'published') publishedProblems.push(problem);
        continue;
      }

      if (!pathMatchesCase(photoPath, caseId)) {
        const problem = { ...item, kind: 'invalidPath' };
        pathOrType.push(problem);
        if (status === 'published') publishedProblems.push(problem);
        continue;
      }

      const targetBytes = photoBytes(await readTarget(photoPath));
      if (!targetBytes) {
        toCopy.push({ ...item, kind: 'toCopy' });
        continue;
      }

      if (sameBytes(sourceBytes, targetBytes)) {
        identical.push({ ...item, kind: 'identical' });
        continue;
      }

      const problem = { ...item, kind: 'conflict' };
      conflicts.push(problem);
      if (status === 'published') publishedProblems.push(problem);
    }
  }

  return {
    totalCases: rows.length,
    totalPhotos: check.totalPhotos,
    toCopy: toCopy.length,
    identical: identical.length,
    conflict: conflicts.length,
    missing: missing.length,
    pathOrType: pathOrType.length,
    publishedProblems,
    items: [...toCopy, ...identical, ...conflicts, ...missing, ...pathOrType],
  };
}

export function formatInstallationCaseImportPreview(result) {
  const lines = [
    `복사 예정 ${result.toCopy}`,
    `대상 동일 ${result.identical}`,
    `경로 충돌 ${result.conflict}`,
    `원본 누락 ${result.missing}`,
    `경로·형식 오류 ${result.pathOrType}`,
    `공개 사례 문제 ${result.publishedProblems.length}`,
  ];

  for (const item of result.items) {
    if (!PROBLEM_KINDS.has(item.kind)) continue;
    lines.push(`${item.caseId} ${item.path} ${KIND_LABEL[item.kind]}`);
  }

  for (const item of result.publishedProblems) {
    lines.push(`공개 ${item.caseId} ${item.path} ${KIND_LABEL[item.kind]}`);
  }

  return `${lines.join('\n')}\n`;
}

export function createLocalImportPhotoReaders(sourceDir, targetDir) {
  return {
    readSource: createReadPhoto(sourceDir),
    readTarget: createReadPhoto(targetDir),
  };
}

async function readCaseRows(filePath) {
  const text = await readFile(filePath, 'utf8');
  const rows = JSON.parse(text);
  if (!Array.isArray(rows)) {
    throw new Error('사례 목록은 배열이어야 합니다.');
  }
  return rows;
}

async function runCli(argv) {
  const casesPath = argv[2];
  const sourceDir = argv[3];
  const targetDir = argv[4];
  if (!casesPath || !sourceDir || !targetDir) {
    process.stderr.write('사용: node postgres/preview-installation-case-import-photos.js <사례목록.json> <원본폴더> <대상폴더>\n');
    process.exitCode = 2;
    return;
  }

  const rows = await readCaseRows(path.resolve(casesPath));
  const result = await previewInstallationCaseImportPhotos(
    rows,
    createLocalImportPhotoReaders(path.resolve(sourceDir), path.resolve(targetDir)),
  );
  process.stdout.write(formatInstallationCaseImportPreview(result));
  if (result.conflict || result.missing || result.pathOrType || result.publishedProblems.length) {
    process.exitCode = 1;
  }
}

const invoked = process.argv[1]
  && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (invoked) {
  runCli(process.argv).catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : '점검에 실패했습니다.'}\n`);
    process.exitCode = 1;
  });
}
