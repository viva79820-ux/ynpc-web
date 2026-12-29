import assert from 'node:assert/strict';
import { copyInstallationCaseImportPhotos } from './copy-installation-case-import-photos.js';
import {
  CASE_PHOTO_SOURCE_BUCKET,
  createInstallationCaseImportPhotoStores,
} from './installation-case-import-photo-stores.js';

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

function streamOf(bytes) {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

function createMockSupabase(entries) {
  const files = new Map(
    entries.map(([key, bytes]) => [key, Uint8Array.from(bytes)]),
  );
  const calls = [];
  return {
    files,
    calls,
    storage: {
      from(bucket) {
        calls.push({ method: 'from', bucket });
        return {
          async download(path, options, parameters) {
            calls.push({ method: 'download', bucket, path, options, parameters });
            const bytes = files.get(path);
            if (!bytes) return { data: null, error: { message: 'not found' } };
            return { data: new Blob([bytes]), error: null };
          },
        };
      },
    },
  };
}

function createMockBlob(entries = [], options = {}) {
  const files = new Map(
    entries.map(([key, bytes]) => [key, Uint8Array.from(bytes)]),
  );
  const calls = [];
  const failPaths = new Set(options.failPaths || []);
  return {
    files,
    calls,
    failPaths,
    async get(pathname, getOptions) {
      calls.push({ method: 'get', pathname, options: getOptions });
      const bytes = files.get(pathname);
      if (!bytes) return null;
      return { statusCode: 200, stream: streamOf(bytes), blob: { pathname } };
    },
    async put(pathname, body, putOptions) {
      calls.push({ method: 'put', pathname, options: putOptions });
      if (failPaths.has(pathname)) throw new Error('blob-put-failed');
      if (files.has(pathname) && putOptions?.allowOverwrite !== true) {
        throw new Error('blob already exists');
      }
      files.set(pathname, new Uint8Array(body));
      return { pathname };
    },
  };
}

function blobKey(photoPath) {
  return `installation-cases/${photoPath}`;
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
const supabase = createMockSupabase(sourceFiles);
const blob = createMockBlob();
const stores = createInstallationCaseImportPhotoStores({ supabase, blob });
const sourceBefore = snapshotStore(supabase.files);

const first = await copyInstallationCaseImportPhotos(rows, stores);
record('normal copy writes four passing photos', first.copied.length === 4 && first.skipped.length === 0);
record(
  'copied photos keep case uuid, path, and order',
  first.copied[0].path === publishedJpg
    && first.copied[1].path === publishedPng
    && first.copied[2].path === draftWebp
    && first.copied[3].path === privateJpg,
);
record(
  'source reads use the existing private bucket and case uuid path',
  supabase.calls.some((call) => call.method === 'from' && call.bucket === CASE_PHOTO_SOURCE_BUCKET)
    && supabase.calls.some((call) => call.method === 'download' && call.path === publishedJpg)
    && CASE_PHOTO_SOURCE_BUCKET === 'installation-case-photos',
);
record(
  'target writes keep installation-cases/caseUUID/photoUUID and do not overwrite',
  blob.calls.some((call) => (
    call.method === 'put'
    && call.pathname === blobKey(publishedJpg)
    && call.options.access === 'private'
    && call.options.addRandomSuffix === false
    && call.options.allowOverwrite === false
  )),
);
record(
  'target store has the same bytes at the original photo paths',
  sameBytes(blob.files.get(blobKey(publishedJpg)), jpeg)
    && sameBytes(blob.files.get(blobKey(publishedPng)), png)
    && sameBytes(blob.files.get(blobKey(draftWebp)), webp)
    && sameBytes(blob.files.get(blobKey(privateJpg)), jpeg),
);
record(
  'copied photos can be read again from the target store',
  sameBytes(await stores.readTarget(publishedJpg), jpeg)
    && sameBytes(await stores.readTarget(draftWebp), webp)
    && sameBytes(await stores.readTarget(privateJpg), jpeg),
);
record('source files stay the same after copy', snapshotStore(supabase.files) === sourceBefore);
record('case rows stay the same after copy', snapshotRows(rows) === rowsBefore);

const second = await copyInstallationCaseImportPhotos(rows, stores);
record('same data rerun skips identical photos', second.copied.length === 0 && second.skipped.length === 4);
record(
  'same data rerun does not write again',
  blob.calls.filter((call) => call.method === 'put').length === 4,
);

const missingRows = [
  ...rows,
  {
    id: missingId,
    status: 'published',
    photo_paths: [missingPng],
  },
];
const missingSupabase = createMockSupabase(sourceFiles);
const missingBlob = createMockBlob();
const missingStores = createInstallationCaseImportPhotoStores({
  supabase: missingSupabase,
  blob: missingBlob,
});
const missing = await copyInstallationCaseImportPhotos(missingRows, missingStores);
record(
  'missing original photo is not copied',
  !missingBlob.files.has(blobKey(missingPng)) && missing.copied.length === 4,
);
record(
  'missing original photo is reported from the read-only check',
  missing.check.missing === 1
    && missing.notCopied.some((item) => item.kind === 'missing' && item.path === missingPng)
    && missing.check.publishedMissing.some((item) => item.path === missingPng),
);
record(
  'passing photos are still copied when another original is missing',
  sameBytes(missingBlob.files.get(blobKey(publishedJpg)), jpeg)
    && sameBytes(await missingStores.readTarget(privateJpg), jpeg),
);

const conflictBlob = createMockBlob([
  [blobKey(publishedJpg), jpegOther],
  [blobKey(publishedPng), png],
  [blobKey(draftWebp), webp],
  [blobKey(privateJpg), jpeg],
]);
const conflictStores = createInstallationCaseImportPhotoStores({
  supabase: createMockSupabase(sourceFiles),
  blob: conflictBlob,
});
const conflict = await copyInstallationCaseImportPhotos(rows, conflictStores);
record(
  'same path with a different file is reported and not overwritten',
  conflict.conflicts.length === 1
    && conflict.conflicts[0].path === publishedJpg
    && sameBytes(conflictBlob.files.get(blobKey(publishedJpg)), jpegOther)
    && conflict.copied.length === 0
    && conflict.skipped.length === 3,
);
record(
  'conflicted target file stays readable as the original different bytes',
  sameBytes(await conflictStores.readTarget(publishedJpg), jpegOther),
);

const failBlob = createMockBlob([], { failPaths: [blobKey(draftWebp)] });
const failStores = createInstallationCaseImportPhotoStores({
  supabase: createMockSupabase(sourceFiles),
  blob: failBlob,
});
const failed = await copyInstallationCaseImportPhotos(rows, failStores);
record(
  'target write failure is reported and the failed file is absent',
  failed.failed.length === 1
    && failed.failed[0].path === draftWebp
    && failed.failed[0].kind === 'writeFailed'
    && !failBlob.files.has(blobKey(draftWebp))
    && failed.copied.length === 3,
);
record(
  'successful copies stay after a later write failure',
  sameBytes(await failStores.readTarget(publishedJpg), jpeg)
    && sameBytes(await failStores.readTarget(privateJpg), jpeg),
);

failBlob.failPaths.delete(blobKey(draftWebp));
const retry = await copyInstallationCaseImportPhotos(rows, failStores);
record(
  'retry after write failure copies only the previously failed photo',
  retry.copied.length === 1
    && retry.copied[0].path === draftWebp
    && retry.skipped.length === 3
    && retry.failed.length === 0,
);
record(
  'retry stores the missing target file and it can be read again',
  sameBytes(await failStores.readTarget(draftWebp), webp),
);

const beforeInvalid = supabase.calls.length + blob.calls.length;
record('invalid source path is not downloaded', (await stores.readSource('../outside.jpg')) === null);
record('invalid target path is not read', (await stores.readTarget('https://example.invalid/x.jpg')) === null);
let invalidWrite = false;
try {
  await stores.writeTarget('../outside.jpg', jpeg);
} catch (error) {
  invalidWrite = error instanceof Error;
}
record('invalid target path is not written', invalidWrite);
record(
  'invalid paths do not call the injected SDKs',
  supabase.calls.length + blob.calls.length === beforeInvalid,
);

let missingProviders = false;
try {
  createInstallationCaseImportPhotoStores({});
} catch (error) {
  missingProviders = error instanceof Error;
}
record('missing injected SDKs are rejected', missingProviders);

console.log(`passed ${passed}`);
