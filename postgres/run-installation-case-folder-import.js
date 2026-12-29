/** 로컬 원본·대상 폴더에서 사진을 옮긴 뒤 사례 행을 등록한다. */

import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { isCasePhotoPath } from '../lib/installation-case-photo.js';
import { createReadPhoto } from './read-installation-case-photo.js';
import { runInstallationCaseLocalImport } from './run-installation-case-local-import.js';

const REASON_LABEL = {
  sourcePhoto: '원본 사진',
  conflict: '경로 충돌',
  saveFailed: '대상 저장 실패',
  targetPhoto: '대상 사진',
  targetMismatch: '대상 불일치',
};

const ISSUE_LABEL = {
  missing: '원본 누락',
  invalidPath: '경로 오류',
  typeMismatch: '형식 오류',
};

function isInsideRoot(rootReal, targetReal) {
  const relative = path.relative(rootReal, targetReal);
  if (!relative || path.isAbsolute(relative)) return false;
  return relative.split(path.sep)[0] !== '..';
}

export function createWritePhoto(rootDirectory) {
  return async function writePhoto(photoPath, bytes) {
    if (!isCasePhotoPath(photoPath)) {
      throw new Error('사진 경로가 올바르지 않습니다.');
    }

    const root = path.resolve(String(rootDirectory || '').trim());
    if (!root) throw new Error('사진 저장 폴더가 없습니다.');

    await mkdir(root, { recursive: true });
    const rootReal = await realpath(root);
    const caseId = String(photoPath).slice(0, 36);
    const photoName = String(photoPath).slice(37);
    const caseDir = path.resolve(rootReal, caseId);
    if (!isInsideRoot(rootReal, caseDir) || path.basename(caseDir) !== caseId) {
      throw new Error('사진 저장 경로가 올바르지 않습니다.');
    }

    await mkdir(caseDir, { recursive: true });
    const caseReal = await realpath(caseDir);
    if (!isInsideRoot(rootReal, caseReal)) {
      throw new Error('사진 저장 경로가 올바르지 않습니다.');
    }

    const target = path.resolve(caseReal, photoName);
    if (!isInsideRoot(caseReal, target) || path.basename(target) !== photoName) {
      throw new Error('사진 저장 경로가 올바르지 않습니다.');
    }

    await writeFile(target, bytes, { flag: 'wx' });
    const writtenReal = await realpath(target);
    if (!isInsideRoot(rootReal, writtenReal)) {
      throw new Error('사진 저장 경로가 올바르지 않습니다.');
    }
  };
}

export function createLocalImportPhotoStores(sourceDir, targetDir) {
  return {
    readSource: createReadPhoto(sourceDir),
    readTarget: createReadPhoto(targetDir),
    writeTarget: createWritePhoto(targetDir),
  };
}

function listFiles(items, label) {
  return (items || []).map((item) => `${label} ${item.caseId} ${item.path}`);
}

export function formatInstallationCaseFolderImport(result) {
  const copied = result.copy?.copied || [];
  const skipped = result.copy?.skipped || [];
  const imported = Boolean(result.imported);
  const lines = [
    `복사 ${copied.length}`,
    `건너뜀 ${skipped.length}`,
    `등록 ${imported ? result.import?.inserted ?? 0 : 0}`,
    `건너뛴 행 ${imported ? result.import?.skipped ?? 0 : 0}`,
    `전체 ${imported ? result.import?.total ?? 0 : 0}`,
  ];

  lines.push(...listFiles(copied, '복사'));
  lines.push(...listFiles(skipped, '건너뜀'));

  if (!result.ok) {
    for (const reason of result.reasons || []) {
      lines.push(`실패 ${REASON_LABEL[reason] || reason}`);
    }
    for (const item of result.sourceCheck?.issues || []) {
      lines.push(`${item.caseId} ${item.path} ${ISSUE_LABEL[item.kind] || item.kind}`);
    }
    for (const item of result.copy?.conflicts || []) {
      lines.push(`${item.caseId} ${item.path} 경로 충돌`);
    }
    for (const item of result.copy?.failed || []) {
      const kind = item.kind === 'writeFailed' ? '대상 저장 실패' : '원본 누락';
      lines.push(`${item.caseId} ${item.path} ${kind}`);
    }
    for (const item of result.targetCheck?.issues || []) {
      lines.push(`${item.caseId} ${item.path} 대상 ${ISSUE_LABEL[item.kind] || item.kind}`);
    }
    for (const item of result.targetMismatches || []) {
      lines.push(`${item.caseId} ${item.path} 대상 불일치`);
    }
  }

  return `${lines.join('\n')}\n`;
}

async function readCaseRows(filePath) {
  const text = await readFile(filePath, 'utf8');
  const rows = JSON.parse(text);
  if (!Array.isArray(rows)) {
    throw new Error('사례 목록은 배열이어야 합니다.');
  }
  return rows;
}

function importFailureMessage(error) {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('Installation case conflict')) return '같은 사례 ID의 내용이 달라 등록하지 않았습니다.';
  if (message.includes('Invalid installation case row')) return '사례 목록 형식이 올바르지 않습니다.';
  if (message.includes('Invalid case photos')) return '사례 사진 경로가 올바르지 않습니다.';
  return '사례 등록에 실패했습니다.';
}

async function runCli(argv) {
  const casesPath = argv[2];
  const sourceDir = argv[3];
  const targetDir = argv[4];
  if (!casesPath || !sourceDir || !targetDir) {
    process.stderr.write('사용: node postgres/run-installation-case-folder-import.js <사례목록.json> <원본폴더> <대상폴더>\n');
    process.exitCode = 2;
    return;
  }

  if (!process.env.DATABASE_URL || !String(process.env.DATABASE_URL).trim()) {
    process.stderr.write('DATABASE_URL이 필요합니다.\n');
    process.exitCode = 2;
    return;
  }

  const rows = await readCaseRows(path.resolve(casesPath));
  const stores = createLocalImportPhotoStores(path.resolve(sourceDir), path.resolve(targetDir));
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

  try {
    await client.connect();
  } catch {
    process.stderr.write('데이터베이스에 연결하지 못했습니다.\n');
    process.exitCode = 1;
    return;
  }

  try {
    const result = await runInstallationCaseLocalImport(
      (sql, params) => client.query(sql, params),
      rows,
      stores,
    );
    process.stdout.write(formatInstallationCaseFolderImport(result));
    if (!result.ok) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${importFailureMessage(error)}\n`);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

const invoked = process.argv[1]
  && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (invoked) {
  runCli(process.argv).catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : '이전에 실패했습니다.'}\n`);
    process.exitCode = 1;
  });
}
