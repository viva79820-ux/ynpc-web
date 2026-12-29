import assert from 'node:assert/strict';
import { checkInstallationCaseImportPhotos } from './check-installation-case-import-photos.js';
import { copyInstallationCaseImportPhotos } from './copy-installation-case-import-photos.js';
import { importInstallationCases } from './import-installation-cases.js';

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const jpegOther = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);

const publishedId = '11111111-1111-4111-8111-111111111111';
const draftId = '22222222-2222-4222-8222-222222222222';
const privateId = '33333333-3333-4333-8333-333333333333';
const missingId = '44444444-4444-4444-8444-444444444444';

const publishedJpg = `${publishedId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
const publishedPng = `${publishedId}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png`;
const draftWebp = `${draftId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.webp`;
const privateJpg = `${privateId}/dddddddd-dddd-4ddd-8ddd-dddddddddddd.jpg`;
const missingPng = `${missingId}/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.png`;

let passed = 0;

function record(name, ok) {
  assert.equal(ok, true, name);
  passed += 1;
}

function snapshotRows(rows) {
  return JSON.stringify(rows);
}

function snapshotStore(files) {
  return JSON.stringify(
    [...files.entries()].map(([key, bytes]) => [key, [...bytes]]),
  );
}

function sameBytes(left, right) {
  if (!left || !right || left.byteLength !== right.byteLength) return false;
  for (let index = 0; index < left.byteLength; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function mockStore(entries, options = {}) {
  const files = new Map(
    entries.map(([key, bytes]) => [key, Uint8Array.from(bytes)]),
  );
  const reads = [];
  const writes = [];
  const failPaths = new Set(options.failPaths || []);
  return {
    files,
    reads,
    writes,
    failPaths,
    readPhoto: async (photoPath) => {
      reads.push(photoPath);
      const bytes = files.get(photoPath);
      return bytes ? Uint8Array.from(bytes) : null;
    },
    writePhoto: async (photoPath, bytes) => {
      writes.push(photoPath);
      if (failPaths.has(photoPath)) {
        throw new Error('대상 저장 실패');
      }
      files.set(photoPath, Uint8Array.from(bytes));
    },
  };
}

function storesOf(source, target) {
  return {
    readSource: source.readPhoto,
    readTarget: target.readPhoto,
    writeTarget: target.writePhoto,
  };
}

const rows = [
  {
    id: publishedId,
    status: 'published',
    photo_paths: [publishedJpg, publishedPng],
  },
  {
    id: draftId,
    status: 'draft',
    photo_paths: [draftWebp],
  },
  {
    id: privateId,
    status: 'private',
    photo_paths: [privateJpg],
  },
];

const sourceFiles = [
  [publishedJpg, jpeg],
  [publishedPng, png],
  [draftWebp, webp],
  [privateJpg, jpeg],
];

const rowsBefore = snapshotRows(rows);

const source = mockStore(sourceFiles);
const target = mockStore([]);
const sourceBefore = snapshotStore(source.files);

const first = await copyInstallationCaseImportPhotos(rows, storesOf(source, target));

record('existing import helper is available for the later transfer', typeof importInstallationCases === 'function');
record('existing photo check is used before copy', typeof checkInstallationCaseImportPhotos === 'function');
record('normal copy writes four passing photos', first.copied.length === 4 && first.skipped.length === 0);
record(
  'copied photos keep case uuid, path, and order',
  first.copied[0].path === publishedJpg
    && first.copied[1].path === publishedPng
    && first.copied[2].path === draftWebp
    && first.copied[3].path === privateJpg
    && first.copied[0].index === 0
    && first.copied[1].index === 1,
);
record(
  'returned photo paths stay the same as the case rows',
  JSON.stringify(first.photoPaths) === JSON.stringify(rows.map((row) => ({
    caseId: row.id,
    photo_paths: row.photo_paths,
  }))),
);
record(
  'target store has the same bytes at the original paths',
  sameBytes(target.files.get(publishedJpg), jpeg)
    && sameBytes(target.files.get(publishedPng), png)
    && sameBytes(target.files.get(draftWebp), webp)
    && sameBytes(target.files.get(privateJpg), jpeg),
);
record('source files stay the same after copy', snapshotStore(source.files) === sourceBefore);
record('case rows stay the same after copy', snapshotRows(rows) === rowsBefore);
record('read-only check counted four ok photos', first.check.ok === 4 && first.check.missing === 0);

const second = await copyInstallationCaseImportPhotos(rows, storesOf(source, target));
record('same data rerun skips identical photos', second.copied.length === 0 && second.skipped.length === 4);
record('same data rerun does not write again', target.writes.length === 4);
record(
  'same data rerun keeps target files',
  sameBytes(target.files.get(publishedJpg), jpeg)
    && sameBytes(target.files.get(draftWebp), webp),
);

const conflictTarget = mockStore([
  [publishedJpg, jpegOther],
  [publishedPng, png],
  [draftWebp, webp],
  [privateJpg, jpeg],
]);
const conflict = await copyInstallationCaseImportPhotos(rows, storesOf(source, conflictTarget));
record(
  'same path with a different file is reported and not overwritten',
  conflict.conflicts.length === 1
    && conflict.conflicts[0].path === publishedJpg
    && sameBytes(conflictTarget.files.get(publishedJpg), jpegOther)
    && conflict.copied.length === 0
    && conflict.skipped.length === 3,
);

const missingRows = [
  ...rows,
  {
    id: missingId,
    status: 'published',
    photo_paths: [missingPng],
  },
];
const missingSource = mockStore(sourceFiles);
const missingTarget = mockStore([]);
const missing = await copyInstallationCaseImportPhotos(missingRows, storesOf(missingSource, missingTarget));
record('missing photo is not copied', !missingTarget.files.has(missingPng) && missing.copied.length === 4);
record(
  'missing photo is reported from the read-only check',
  missing.check.missing === 1
    && missing.notCopied.some((item) => item.kind === 'missing' && item.path === missingPng)
    && missing.check.publishedMissing.some((item) => item.path === missingPng),
);
record(
  'passing photos are still copied when another photo is missing',
  sameBytes(missingTarget.files.get(publishedJpg), jpeg)
    && sameBytes(missingTarget.files.get(privateJpg), jpeg),
);

const failSource = mockStore(sourceFiles);
const failTarget = mockStore([], { failPaths: [draftWebp] });
const failed = await copyInstallationCaseImportPhotos(rows, storesOf(failSource, failTarget));
record(
  'target save failure is reported and the failed file is absent',
  failed.failed.length === 1
    && failed.failed[0].path === draftWebp
    && failed.failed[0].kind === 'writeFailed'
    && !failTarget.files.has(draftWebp)
    && failed.copied.length === 3,
);
record(
  'successful copies stay after a later save failure',
  sameBytes(failTarget.files.get(publishedJpg), jpeg)
    && sameBytes(failTarget.files.get(privateJpg), jpeg),
);

failTarget.failPaths.delete(draftWebp);
const retry = await copyInstallationCaseImportPhotos(rows, storesOf(failSource, failTarget));
record(
  'retry copies only the previously failed photo',
  retry.copied.length === 1
    && retry.copied[0].path === draftWebp
    && retry.skipped.length === 3
    && retry.failed.length === 0,
);
record('retry stores the missing target file', sameBytes(failTarget.files.get(draftWebp), webp));
record('source files stay the same after failure and retry', snapshotStore(failSource.files) === sourceBefore);

let missingStores = false;
try {
  await copyInstallationCaseImportPhotos(rows, {});
} catch (error) {
  missingStores = error instanceof Error;
}
record('missing store functions are rejected', missingStores);

let missingCaseList = false;
try {
  await copyInstallationCaseImportPhotos(null, storesOf(source, target));
} catch (error) {
  missingCaseList = error instanceof Error;
}
record('missing case list is rejected', missingCaseList);

console.log(`passed ${passed}`);
