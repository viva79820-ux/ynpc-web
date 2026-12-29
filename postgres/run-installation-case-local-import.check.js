import assert from 'node:assert/strict';
import { runInstallationCaseLocalImport } from './run-installation-case-local-import.js';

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
  const writes = [];
  const reads = [];
  const failPaths = new Set(options.failPaths || []);
  return {
    files,
    writes,
    reads,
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
const successQuery = mockQuery();

const first = await runInstallationCaseLocalImport(
  successQuery.query,
  rows,
  storesOf(source, target),
);

record('successful local import registers cases after photo confirm', first.ok && first.imported);
record('successful import called the existing import helper once', successQuery.calls.length === 1);
record(
  'successful import keeps original case rows in the import payload',
  JSON.parse(successQuery.calls[0].params[0])[0].id === publishedId
    && JSON.parse(successQuery.calls[0].params[0])[0].photo_paths[0] === publishedJpg
    && JSON.parse(successQuery.calls[0].params[0])[0].photo_paths[1] === publishedPng,
);
record(
  'target store has confirmed photos in original order',
  sameBytes(target.files.get(publishedJpg), jpeg)
    && sameBytes(target.files.get(publishedPng), png)
    && sameBytes(target.files.get(draftWebp), webp)
    && sameBytes(target.files.get(privateJpg), jpeg)
    && first.targetCheck.ok === 4
    && first.targetMismatches.length === 0,
);
record('source files stay the same after successful import', snapshotStore(source.files) === sourceBefore);
record('case rows stay the same after successful import', snapshotRows(rows) === rowsBefore);

const rerunQuery = mockQuery();
const rerun = await runInstallationCaseLocalImport(
  rerunQuery.query,
  rows,
  storesOf(source, target),
);
record('same data rerun reuses identical files', rerun.ok && rerun.copy.skipped.length === 4 && rerun.copy.copied.length === 0);
record('same data rerun does not write photos again', target.writes.length === 4);
record('same data rerun still calls import once', rerunQuery.calls.length === 1);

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
const missingQuery = mockQuery();
const missing = await runInstallationCaseLocalImport(
  missingQuery.query,
  missingRows,
  storesOf(missingSource, missingTarget),
);
record(
  'missing photo stops before DB registration',
  missing.ok === false
    && missing.imported === false
    && missing.reasons.includes('sourcePhoto')
    && missingQuery.calls.length === 0,
);
record(
  'missing photo is reported with the published path',
  missing.sourceCheck.publishedMissing.some((item) => item.path === missingPng),
);

const conflictTarget = mockStore([
  [publishedJpg, jpegOther],
  [publishedPng, png],
  [draftWebp, webp],
  [privateJpg, jpeg],
]);
const conflictQuery = mockQuery();
const conflict = await runInstallationCaseLocalImport(
  conflictQuery.query,
  rows,
  storesOf(source, conflictTarget),
);
record(
  'photo conflict stops before DB registration and keeps the other file',
  conflict.ok === false
    && conflict.imported === false
    && conflict.reasons.includes('conflict')
    && conflictQuery.calls.length === 0
    && sameBytes(conflictTarget.files.get(publishedJpg), jpegOther),
);

const failSource = mockStore(sourceFiles);
const failTarget = mockStore([], { failPaths: [draftWebp] });
const failQuery = mockQuery();
const failed = await runInstallationCaseLocalImport(
  failQuery.query,
  rows,
  storesOf(failSource, failTarget),
);
record(
  'target save failure stops before DB registration',
  failed.ok === false
    && failed.imported === false
    && failed.reasons.includes('saveFailed')
    && failQuery.calls.length === 0
    && !failTarget.files.has(draftWebp),
);

failTarget.failPaths.delete(draftWebp);
const retryQuery = mockQuery();
const retry = await runInstallationCaseLocalImport(
  retryQuery.query,
  rows,
  storesOf(failSource, failTarget),
);
record(
  'retry after save failure reuses copied files and then registers',
  retry.ok
    && retry.imported
    && retry.copy.copied.length === 1
    && retry.copy.copied[0].path === draftWebp
    && retry.copy.skipped.length === 3
    && retryQuery.calls.length === 1
    && sameBytes(failTarget.files.get(draftWebp), webp),
);

const otherCaseId = '66666666-6666-4666-8666-666666666666';
const invalidCasePath = `${otherCaseId}/dddddddd-dddd-4ddd-8ddd-dddddddddddd.jpg`;
const invalidRows = [
  {
    id: publishedId,
    status: 'published',
    photo_paths: [publishedJpg, invalidCasePath],
  },
];
const invalidSource = mockStore([
  [publishedJpg, jpeg],
  [invalidCasePath, jpeg],
]);
const invalidTarget = mockStore([]);
const invalidQuery = mockQuery();
const invalid = await runInstallationCaseLocalImport(
  invalidQuery.query,
  invalidRows,
  storesOf(invalidSource, invalidTarget),
);
record(
  'invalid path stops before DB registration',
  invalid.ok === false
    && invalid.imported === false
    && invalid.reasons.includes('sourcePhoto')
    && invalid.sourceCheck.invalidPath === 1
    && invalidQuery.calls.length === 0,
);
record(
  'invalid path is not passed to later comparison reads',
  !invalidSource.reads.includes(invalidCasePath)
    && !invalidTarget.reads.includes(invalidCasePath)
    && invalidSource.reads.includes(publishedJpg)
    && invalidTarget.reads.includes(publishedJpg),
);
record(
  'invalid path is not copied to the target store',
  !invalidTarget.files.has(invalidCasePath)
    && sameBytes(invalidTarget.files.get(publishedJpg), jpeg),
);

let missingQueryFn = false;
try {
  await runInstallationCaseLocalImport(null, rows, storesOf(source, target));
} catch (error) {
  missingQueryFn = error instanceof Error;
}
record('missing query function is rejected', missingQueryFn);

let missingCaseList = false;
try {
  await runInstallationCaseLocalImport(successQuery.query, null, storesOf(source, target));
} catch (error) {
  missingCaseList = error instanceof Error;
}
record('missing case list is rejected', missingCaseList);

console.log(`passed ${passed}`);
