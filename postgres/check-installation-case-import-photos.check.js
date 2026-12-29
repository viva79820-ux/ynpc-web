import assert from 'node:assert/strict';
import { checkInstallationCaseImportPhotos } from './check-installation-case-import-photos.js';
import { importInstallationCases } from './import-installation-cases.js';

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);

const publishedOk = '11111111-1111-4111-8111-111111111111';
const publishedMissingId = '22222222-2222-4222-8222-222222222222';
const draftMissingId = '33333333-3333-4333-8333-333333333333';
const invalidPathId = '44444444-4444-4444-8444-444444444444';
const mismatchId = '55555555-5555-4555-8555-555555555555';
const otherCaseId = '66666666-6666-4666-8666-666666666666';

const publishedOkPath = `${publishedOk}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
const publishedMissingPath = `${publishedMissingId}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png`;
const draftMissingPath = `${draftMissingId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.webp`;
const invalidCasePath = `${otherCaseId}/dddddddd-dddd-4ddd-8ddd-dddddddddddd.jpg`;
const mismatchPath = `${mismatchId}/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.jpg`;
const publishedWebpPath = `${publishedOk}/ffffffff-ffff-4fff-8fff-ffffffffffff.webp`;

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

function mockStore(entries) {
  const files = new Map(entries);
  const reads = [];
  let writes = 0;
  return {
    files,
    reads,
    writes: () => writes,
    readPhoto: async (photoPath) => {
      reads.push(photoPath);
      const bytes = files.get(photoPath);
      return bytes ? Uint8Array.from(bytes) : null;
    },
    writePhoto() {
      writes += 1;
    },
  };
}

const rows = [
  {
    id: publishedOk,
    status: 'published',
    photo_paths: [publishedOkPath, publishedWebpPath],
  },
  {
    id: publishedMissingId,
    status: 'published',
    photo_paths: [publishedMissingPath],
  },
  {
    id: draftMissingId,
    status: 'draft',
    photo_paths: [draftMissingPath],
  },
  {
    id: invalidPathId,
    status: 'published',
    photo_paths: [invalidCasePath],
  },
  {
    id: mismatchId,
    status: 'private',
    photo_paths: [mismatchPath],
  },
];

const store = mockStore([
  [publishedOkPath, jpeg],
  [publishedWebpPath, webp],
  [invalidCasePath, jpeg],
  [mismatchPath, png],
]);

const rowsBefore = snapshotRows(rows);
const storeBefore = snapshotStore(store.files);

const result = await checkInstallationCaseImportPhotos(rows, store.readPhoto);

record('existing import helper is available for the later transfer', typeof importInstallationCases === 'function');
record('check counts five cases', result.totalCases === 5);
record('check counts six photo paths', result.totalPhotos === 6);
record('matching jpg and webp photos are ok', result.ok === 2);
record('missing files are counted separately', result.missing === 2);
record('wrong case path is counted separately', result.invalidPath === 1);
record('extension and file type mismatch is counted separately', result.typeMismatch === 1);
record(
  'published missing photo is listed with case id and path',
  result.publishedMissing.length === 1
    && result.publishedMissing[0].caseId === publishedMissingId
    && result.publishedMissing[0].path === publishedMissingPath
    && result.publishedMissing[0].index === 0,
);
record(
  'draft missing photo is not listed as a published gap',
  result.publishedMissing.every((item) => item.caseId !== draftMissingId),
);
record(
  'issues keep the four kinds',
  result.issues.filter((item) => item.kind === 'missing').length === 2
    && result.issues.some((item) => item.kind === 'invalidPath' && item.path === invalidCasePath)
    && result.issues.some((item) => item.kind === 'typeMismatch' && item.path === mismatchPath && item.detected === 'png'),
);
record('invalid path is not read from storage', !store.reads.includes(invalidCasePath));
record('valid paths are read from storage', store.reads.includes(publishedOkPath) && store.reads.includes(mismatchPath));
record('rows stay the same after the check', snapshotRows(rows) === rowsBefore);
record('mock store files stay the same after the check', snapshotStore(store.files) === storeBefore);
record('mock store is not written', store.writes() === 0);

let missingReader = false;
try {
  await checkInstallationCaseImportPhotos(rows, null);
} catch (error) {
  missingReader = error instanceof Error;
}
record('missing read function is rejected', missingReader);

let missingRows = false;
try {
  await checkInstallationCaseImportPhotos(null, store.readPhoto);
} catch (error) {
  missingRows = error instanceof Error;
}
record('missing case list is rejected', missingRows);

console.log(`passed ${passed}`);
