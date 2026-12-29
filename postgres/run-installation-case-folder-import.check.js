import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInstallationCaseLocalImport } from './run-installation-case-local-import.js';
import {
  createLocalImportPhotoStores,
  createWritePhoto,
  formatInstallationCaseFolderImport,
} from './run-installation-case-folder-import.js';

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const jpegOther = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);

const publishedId = '11111111-1111-4111-8111-111111111111';
const draftId = '22222222-2222-4222-8222-222222222222';
const privateId = '33333333-3333-4333-8333-333333333333';
const missingId = '44444444-4444-4444-8444-444444444444';
const conflictId = '77777777-7777-4777-8777-777777777777';

const publishedJpg = `${publishedId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
const publishedPng = `${publishedId}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png`;
const draftWebp = `${draftId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.webp`;
const privateJpg = `${privateId}/dddddddd-dddd-4ddd-8ddd-dddddddddddd.jpg`;
const missingPng = `${missingId}/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.png`;
const conflictJpg = `${conflictId}/12121212-1212-4121-8121-121212121212.jpg`;

let passed = 0;

function record(name, ok) {
  assert.equal(ok, true, name);
  passed += 1;
}

async function writePhoto(root, photoPath, bytes) {
  const full = path.join(root, photoPath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
}

function mockQuery() {
  const calls = [];
  return {
    calls,
    query: async (sql, params) => {
      calls.push({ sql, params });
      const rows = JSON.parse(params[0]);
      return { rows: [{ result: { inserted: rows.length, skipped: 0, total: rows.length } }] };
    },
  };
}

const work = await mkdtemp(path.join(tmpdir(), 'ynpc-case-folder-import-'));
const sourceDir = path.join(work, 'source');
const targetDir = path.join(work, 'target');
const casesPath = path.join(work, 'cases.json');
const command = fileURLToPath(new URL('./run-installation-case-folder-import.js', import.meta.url));
const previewCommand = fileURLToPath(new URL('./preview-installation-case-import-photos.js', import.meta.url));

try {
  await mkdir(sourceDir, { recursive: true });
  await mkdir(targetDir, { recursive: true });
  await writePhoto(sourceDir, publishedJpg, jpeg);
  await writePhoto(sourceDir, publishedPng, png);
  await writePhoto(sourceDir, draftWebp, webp);
  await writePhoto(sourceDir, privateJpg, jpeg);
  await writePhoto(targetDir, publishedPng, png);

  const rows = [
    { id: publishedId, status: 'published', photo_paths: [publishedJpg, publishedPng], title: '가짜 공개' },
    { id: draftId, status: 'draft', photo_paths: [draftWebp], summary: '가짜 요약' },
    { id: privateId, status: 'private', photo_paths: [privateJpg] },
  ];
  await writeFile(casesPath, `${JSON.stringify(rows)}\n`);

  const stores = createLocalImportPhotoStores(sourceDir, targetDir);
  const firstQuery = mockQuery();
  const first = await runInstallationCaseLocalImport(firstQuery.query, rows, stores);
  const firstOutput = formatInstallationCaseFolderImport(first);

  record('existing local import procedure is reused', typeof runInstallationCaseLocalImport === 'function');
  record('successful folder import registers after photo confirm', first.ok && first.imported && firstQuery.calls.length === 1);
  record('copied and skipped files are counted', first.copy.copied.length === 3 && first.copy.skipped.length === 1);
  record(
    'success output shows copied, skipped, and registered counts',
    firstOutput.includes('복사 3')
      && firstOutput.includes('건너뜀 1')
      && firstOutput.includes('등록 3')
      && firstOutput.includes(`복사 ${publishedId} ${publishedJpg}`)
      && firstOutput.includes(`건너뜀 ${publishedId} ${publishedPng}`),
  );
  record('success output does not include case titles or file bytes', !firstOutput.includes('가짜 공개') && !firstOutput.includes('가짜 요약') && !firstOutput.includes('JFIF'));

  const rerunQuery = mockQuery();
  const rerun = await runInstallationCaseLocalImport(rerunQuery.query, rows, stores);
  const rerunOutput = formatInstallationCaseFolderImport(rerun);
  record('same data rerun skips identical files', rerun.ok && rerun.copy.copied.length === 0 && rerun.copy.skipped.length === 4);
  record('rerun output shows skipped files', rerunOutput.includes('복사 0') && rerunOutput.includes('건너뜀 4'));

  const missingRows = [
    ...rows,
    { id: missingId, status: 'published', photo_paths: [missingPng], title: '가짜 누락' },
  ];
  const missingTarget = path.join(work, 'missing-target');
  await mkdir(missingTarget, { recursive: true });
  const missingQuery = mockQuery();
  const missing = await runInstallationCaseLocalImport(
    missingQuery.query,
    missingRows,
    createLocalImportPhotoStores(sourceDir, missingTarget),
  );
  const missingOutput = formatInstallationCaseFolderImport(missing);
  record(
    'missing photo stops before DB registration',
    missing.ok === false && missing.imported === false && missingQuery.calls.length === 0,
  );
  record(
    'missing output shows the failure cause without the case title',
    missingOutput.includes('등록 0')
      && missingOutput.includes('실패 원본 사진')
      && missingOutput.includes(`${missingId} ${missingPng} 원본 누락`)
      && !missingOutput.includes('가짜 누락'),
  );

  await writePhoto(sourceDir, missingPng, png);
  const retryQuery = mockQuery();
  const retry = await runInstallationCaseLocalImport(
    retryQuery.query,
    missingRows,
    createLocalImportPhotoStores(sourceDir, missingTarget),
  );
  record(
    'retry after missing photo reuses copied files and then registers',
    retry.ok
      && retry.imported
      && retry.copy.copied.some((item) => item.path === missingPng)
      && retry.copy.skipped.length === 4
      && retryQuery.calls.length === 1,
  );

  await writePhoto(sourceDir, conflictJpg, jpeg);
  const conflictTarget = path.join(work, 'conflict-target');
  await mkdir(conflictTarget, { recursive: true });
  await writePhoto(conflictTarget, conflictJpg, jpegOther);
  const conflictRows = [{ id: conflictId, status: 'published', photo_paths: [conflictJpg], title: '가짜 충돌' }];
  const conflictQuery = mockQuery();
  const conflict = await runInstallationCaseLocalImport(
    conflictQuery.query,
    conflictRows,
    createLocalImportPhotoStores(sourceDir, conflictTarget),
  );
  const conflictOutput = formatInstallationCaseFolderImport(conflict);
  const kept = await readFile(path.join(conflictTarget, conflictJpg));
  record(
    'photo conflict stops before DB registration and keeps the other file',
    conflict.ok === false
      && conflict.imported === false
      && conflictQuery.calls.length === 0
      && kept[3] === jpegOther[3],
  );
  record(
    'conflict output shows the failure cause without the case title',
    conflictOutput.includes('실패 경로 충돌')
      && conflictOutput.includes(`${conflictId} ${conflictJpg} 경로 충돌`)
      && !conflictOutput.includes('가짜 충돌'),
  );

  let invalidWrite = false;
  try {
    await createWritePhoto(targetDir)('../escape.jpg', jpeg);
  } catch (error) {
    invalidWrite = error instanceof Error;
  }
  record('invalid write path is rejected', invalidWrite);

  const usage = spawnSync(process.execPath, [command], { encoding: 'utf8' });
  record('cli without arguments exits 2', usage.status === 2);
  record('cli usage does not print a connection value', !`${usage.stdout}${usage.stderr}`.includes('postgres://'));

  const missingEnv = spawnSync(process.execPath, [command, casesPath, sourceDir, targetDir], {
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: '' },
  });
  record('cli without DATABASE_URL exits 2', missingEnv.status === 2);
  record('missing DATABASE_URL message does not include a connection value', missingEnv.stderr.includes('DATABASE_URL이 필요합니다.') && !missingEnv.stderr.includes('postgres://'));

  const fakeUrl = 'postgres://review-user:review-secret@127.0.0.1:1/review-db';
  const failedConnect = spawnSync(process.execPath, [command, casesPath, sourceDir, targetDir], {
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: fakeUrl },
  });
  const failedText = `${failedConnect.stdout}${failedConnect.stderr}`;
  record('failed connect exits 1', failedConnect.status === 1);
  record(
    'failed connect does not print the connection value or case body',
    failedText.includes('데이터베이스에 연결하지 못했습니다.')
      && !failedText.includes(fakeUrl)
      && !failedText.includes('review-secret')
      && !failedText.includes('가짜 공개'),
  );

  const previewExists = spawnSync(process.execPath, [previewCommand], { encoding: 'utf8' });
  record('existing read-only preview command is kept', previewExists.status === 2 && previewExists.stderr.includes('preview-installation-case-import-photos.js'));
} finally {
  await rm(work, { recursive: true, force: true });
}

console.log(`passed ${passed}`);
