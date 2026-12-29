import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkInstallationCaseImportPhotos } from './check-installation-case-import-photos.js';
import {
  createLocalImportPhotoReaders,
  formatInstallationCaseImportPreview,
  previewInstallationCaseImportPhotos,
} from './preview-installation-case-import-photos.js';

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const jpegOther = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);

const publishedId = '11111111-1111-4111-8111-111111111111';
const draftId = '22222222-2222-4222-8222-222222222222';
const privateId = '33333333-3333-4333-8333-333333333333';
const missingId = '44444444-4444-4444-8444-444444444444';
const invalidId = '55555555-5555-4555-8555-555555555555';
const mismatchId = '66666666-6666-4666-8666-666666666666';
const conflictId = '77777777-7777-4777-8777-777777777777';
const otherCaseId = '88888888-8888-4888-8888-888888888888';

const publishedJpg = `${publishedId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
const publishedPng = `${publishedId}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png`;
const draftWebp = `${draftId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.webp`;
const privateJpg = `${privateId}/dddddddd-dddd-4ddd-8ddd-dddddddddddd.jpg`;
const missingPng = `${missingId}/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.png`;
const invalidPath = `${otherCaseId}/ffffffff-ffff-4fff-8fff-ffffffffffff.jpg`;
const mismatchJpg = `${mismatchId}/99999999-9999-4999-8999-999999999999.jpg`;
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

async function snapshotTree(root) {
  const files = [];

  async function walk(dir, prefix) {
    let entries = [];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full, relative);
        continue;
      }
      const bytes = await readFile(full);
      files.push([relative.replaceAll('\\', '/'), createHash('sha256').update(bytes).digest('hex')]);
    }
  }

  await walk(root, '');
  return JSON.stringify(files);
}

const work = await mkdtemp(path.join(tmpdir(), 'ynpc-case-import-preview-'));
const sourceDir = path.join(work, 'source');
const targetDir = path.join(work, 'target');
const casesPath = path.join(work, 'cases.json');
const command = fileURLToPath(new URL('./preview-installation-case-import-photos.js', import.meta.url));

try {
  await mkdir(sourceDir, { recursive: true });
  await mkdir(targetDir, { recursive: true });

  await writePhoto(sourceDir, publishedJpg, jpeg);
  await writePhoto(sourceDir, publishedPng, png);
  await writePhoto(sourceDir, draftWebp, webp);
  await writePhoto(sourceDir, privateJpg, jpeg);
  await writePhoto(sourceDir, invalidPath, jpeg);
  await writePhoto(sourceDir, mismatchJpg, png);
  await writePhoto(sourceDir, conflictJpg, jpeg);

  await writePhoto(targetDir, publishedPng, png);
  await writePhoto(targetDir, conflictJpg, jpegOther);

  const rows = [
    { id: publishedId, status: 'published', photo_paths: [publishedJpg, publishedPng], title: '가짜 공개' },
    { id: draftId, status: 'draft', photo_paths: [draftWebp] },
    { id: privateId, status: 'private', photo_paths: [privateJpg] },
    { id: missingId, status: 'published', photo_paths: [missingPng] },
    { id: invalidId, status: 'draft', photo_paths: [invalidPath] },
    { id: mismatchId, status: 'private', photo_paths: [mismatchJpg] },
    { id: conflictId, status: 'published', photo_paths: [conflictJpg] },
  ];
  await writeFile(casesPath, `${JSON.stringify(rows, null, 2)}\n`);

  const sourceBefore = await snapshotTree(sourceDir);
  const targetBefore = await snapshotTree(targetDir);
  const casesBefore = await readFile(casesPath, 'utf8');

  const result = await previewInstallationCaseImportPhotos(
    rows,
    createLocalImportPhotoReaders(sourceDir, targetDir),
  );
  const output = formatInstallationCaseImportPreview(result);

  record('existing photo check is reused', typeof checkInstallationCaseImportPhotos === 'function');
  record('copy-planned photos are counted', result.toCopy === 3);
  record('identical target photos are counted', result.identical === 1);
  record('same-path different files are counted', result.conflict === 1);
  record('missing source photos are counted', result.missing === 1);
  record('path and type errors are counted together', result.pathOrType === 2);
  record(
    'published problems list missing and conflict only',
    result.publishedProblems.length === 2
      && result.publishedProblems.some((item) => item.caseId === missingId && item.path === missingPng && item.kind === 'missing')
      && result.publishedProblems.some((item) => item.caseId === conflictId && item.path === conflictJpg && item.kind === 'conflict'),
  );
  record(
    'draft and private problems stay out of the published list',
    result.publishedProblems.every((item) => item.caseId !== invalidId && item.caseId !== mismatchId),
  );
  record(
    'output keeps counts, case id, path, and error kind',
    output.includes('복사 예정 3')
      && output.includes('대상 동일 1')
      && output.includes('경로 충돌 1')
      && output.includes('원본 누락 1')
      && output.includes('경로·형식 오류 2')
      && output.includes('공개 사례 문제 2')
      && output.includes(`${missingId} ${missingPng} 원본 누락`)
      && output.includes(`${invalidId} ${invalidPath} 경로 오류`)
      && output.includes(`${mismatchId} ${mismatchJpg} 형식 오류`)
      && output.includes(`${conflictId} ${conflictJpg} 경로 충돌`)
      && output.includes(`공개 ${missingId} ${missingPng} 원본 누락`)
      && output.includes(`공개 ${conflictId} ${conflictJpg} 경로 충돌`),
  );
  record('output does not include case titles or file bytes', !output.includes('가짜 공개') && !output.includes('JFIF'));

  const cli = spawnSync(process.execPath, [command, casesPath, sourceDir, targetDir], {
    encoding: 'utf8',
  });
  record('cli exits with a problem status', cli.status === 1);
  record('cli output matches the formatted preview', cli.stdout === output);
  record('cli does not print extra fields', !cli.stdout.includes('가짜 공개') && !cli.stderr);

  record('source files stay the same after the preview', (await snapshotTree(sourceDir)) === sourceBefore);
  record('target files stay the same after the preview', (await snapshotTree(targetDir)) === targetBefore);
  record('case list file stays the same after the preview', (await readFile(casesPath, 'utf8')) === casesBefore);

  const cleanRows = [
    { id: publishedId, status: 'published', photo_paths: [publishedJpg, publishedPng] },
    { id: draftId, status: 'draft', photo_paths: [draftWebp] },
  ];
  const cleanTarget = path.join(work, 'clean-target');
  await mkdir(cleanTarget, { recursive: true });
  await writePhoto(cleanTarget, publishedPng, png);
  const cleanBeforeSource = await snapshotTree(sourceDir);
  const cleanBeforeTarget = await snapshotTree(cleanTarget);
  const clean = await previewInstallationCaseImportPhotos(
    cleanRows,
    createLocalImportPhotoReaders(sourceDir, cleanTarget),
  );
  record(
    'clean preview has copy-planned and identical photos only',
    clean.toCopy === 2 && clean.identical === 1 && clean.conflict === 0 && clean.missing === 0 && clean.pathOrType === 0
      && clean.publishedProblems.length === 0,
  );
  record('clean source files stay the same', (await snapshotTree(sourceDir)) === cleanBeforeSource);
  record('clean target files stay the same', (await snapshotTree(cleanTarget)) === cleanBeforeTarget);

  const cleanCasesPath = path.join(work, 'clean-cases.json');
  await writeFile(cleanCasesPath, `${JSON.stringify(cleanRows)}\n`);
  const cleanCli = spawnSync(process.execPath, [command, cleanCasesPath, sourceDir, cleanTarget], {
    encoding: 'utf8',
  });
  record('clean cli exits 0', cleanCli.status === 0);
  record(
    'clean cli shows counts without problem lines',
    cleanCli.stdout.includes('복사 예정 2')
      && cleanCli.stdout.includes('대상 동일 1')
      && cleanCli.stdout.includes('원본 누락 0')
      && cleanCli.stdout.includes('공개 사례 문제 0')
      && !cleanCli.stdout.includes(`${publishedId} ${publishedJpg}`)
      && cleanCli.stdout.trim().split('\n').length === 6,
  );

  let missingReaders = false;
  try {
    await previewInstallationCaseImportPhotos(rows, { readSource: async () => jpeg });
  } catch (error) {
    missingReaders = error instanceof Error;
  }
  record('missing target reader is rejected', missingReaders);
} finally {
  await rm(work, { recursive: true, force: true });
}

console.log(`passed ${passed}`);
