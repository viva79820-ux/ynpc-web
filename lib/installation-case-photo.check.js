import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  detectCasePhotoType,
  installationCasePhotoExists,
  isCasePhotoBlobConfigured,
  isCasePhotoPath,
  isCasePhotoStorageConfigured,
  readInstallationCasePhoto,
  removeInstallationCasePhoto,
  saveInstallationCasePhoto,
} from './installation-case-photo.js';

const keys = [
  'YNPC_CASE_PHOTO_DIR',
  'VERCEL',
  'BLOB_READ_WRITE_TOKEN',
  'BLOB_STORE_ID',
  'VERCEL_OIDC_TOKEN',
];
const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

function restore() {
  for (const key of keys) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

function clearPhotoEnv() {
  for (const key of keys) delete process.env[key];
}

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00]);
const html = Uint8Array.from(Buffer.from('<html>not-a-photo</html>'));
const caseId = '11111111-1111-4111-8111-111111111111';

function streamOf(bytes) {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

function createMockBlob() {
  const files = new Map();
  const calls = [];
  class BlobNotFoundError extends Error {
    constructor() {
      super('not found');
      this.name = 'BlobNotFoundError';
    }
  }
  return {
    files,
    calls,
    BlobNotFoundError,
    fail: null,
    async put(pathname, body, options) {
      calls.push({ method: 'put', pathname, options });
      if (this.fail === 'put') throw new Error('blob-put-failed');
      assert.equal(options.access, 'private');
      assert.equal(options.addRandomSuffix, false);
      files.set(pathname, new Uint8Array(body));
      return {
        pathname,
        url: `https://example.private.blob.vercel-storage.com/${pathname}`,
      };
    },
    async get(pathname, options) {
      calls.push({ method: 'get', pathname, options });
      if (this.fail === 'get') throw new Error('blob-get-failed');
      assert.equal(options.access, 'private');
      const bytes = files.get(pathname);
      if (!bytes) return null;
      return { statusCode: 200, stream: streamOf(bytes), blob: { pathname } };
    },
    async head(pathname) {
      calls.push({ method: 'head', pathname });
      if (this.fail === 'head') throw new Error('blob-head-failed');
      const bytes = files.get(pathname);
      if (!bytes) throw new BlobNotFoundError();
      return { pathname, size: bytes.byteLength };
    },
    async del(pathname) {
      calls.push({ method: 'del', pathname });
      if (this.fail === 'del') throw new Error('blob-del-failed');
      files.delete(pathname);
    },
  };
}

const work = await mkdtemp(path.join(tmpdir(), 'ynpc-case-photo-'));

try {
  clearPhotoEnv();

  assert.equal(detectCasePhotoType(jpeg), 'jpg');
  assert.equal(detectCasePhotoType(png), 'png');
  assert.equal(detectCasePhotoType(webp), 'webp');
  assert.equal(detectCasePhotoType(gif), null);
  assert.equal(detectCasePhotoType(html), null);

  assert.equal(isCasePhotoStorageConfigured(), false);
  assert.equal(isCasePhotoBlobConfigured(), false);

  process.env.YNPC_CASE_PHOTO_DIR = work;
  assert.equal(isCasePhotoStorageConfigured(), true);

  process.env.VERCEL = '1';
  assert.equal(isCasePhotoStorageConfigured(), false);

  process.env.BLOB_READ_WRITE_TOKEN = 'test-token';
  assert.equal(isCasePhotoBlobConfigured(), true);
  assert.equal(isCasePhotoStorageConfigured(), true);
  clearPhotoEnv();

  process.env.BLOB_STORE_ID = 'store_test';
  process.env.VERCEL_OIDC_TOKEN = 'oidc-test';
  process.env.VERCEL = '1';
  assert.equal(isCasePhotoBlobConfigured(), true);
  assert.equal(isCasePhotoStorageConfigured(), true);
  clearPhotoEnv();

  const savedJpg = await saveInstallationCasePhoto(caseId, jpeg, work);
  assert.equal(isCasePhotoPath(savedJpg.photoPath), true);
  assert.equal(savedJpg.photoPath.startsWith(caseId + '/'), true);
  assert.equal(savedJpg.photoPath.endsWith('.jpg'), true);
  assert.equal('url' in savedJpg, false);
  assert.deepEqual(new Uint8Array(await readFile(path.join(work, savedJpg.photoPath))), jpeg);
  assert.deepEqual(await readInstallationCasePhoto(savedJpg.photoPath, work), jpeg);
  assert.equal(await installationCasePhotoExists(savedJpg.photoPath, work), true);

  const savedPng = await saveInstallationCasePhoto(caseId, png, work);
  assert.equal(savedPng.photoPath.endsWith('.png'), true);
  const savedWebp = await saveInstallationCasePhoto(caseId, webp, work);
  assert.equal(savedWebp.photoPath.endsWith('.webp'), true);

  assert.equal(await readInstallationCasePhoto(`${caseId}/missing.jpg`, work), null);
  assert.equal(await installationCasePhotoExists(`${caseId}/22222222-2222-4222-8222-222222222222.jpg`, work), false);
  assert.equal(await readInstallationCasePhoto('../outside.jpg', work), null);
  assert.equal(await installationCasePhotoExists('../outside.jpg', work), false);

  await assert.rejects(() => saveInstallationCasePhoto(caseId, gif, work), { code: 'CASE_PHOTO_INVALID' });
  await assert.rejects(() => saveInstallationCasePhoto('not-a-uuid', jpeg, work), { code: 'CASE_PHOTO_INVALID' });

  const blocked = path.join(work, 'not-a-folder');
  await writeFile(blocked, 'blocked');
  await assert.rejects(() => saveInstallationCasePhoto(caseId, jpeg, blocked));

  await removeInstallationCasePhoto(savedJpg.photoPath, work);
  assert.equal(await installationCasePhotoExists(savedJpg.photoPath, work), false);

  const mock = createMockBlob();
  const blobSaved = await saveInstallationCasePhoto(caseId, jpeg, undefined, mock);
  assert.equal(isCasePhotoPath(blobSaved.photoPath), true);
  assert.equal(blobSaved.photoPath.startsWith(caseId + '/'), true);
  assert.equal(blobSaved.photoPath.endsWith('.jpg'), true);
  assert.equal('url' in blobSaved, false);
  assert.equal(JSON.stringify(blobSaved).includes('blob.vercel-storage.com'), false);
  assert.equal(mock.calls[0].pathname, `installation-cases/${blobSaved.photoPath}`);
  assert.deepEqual(await readInstallationCasePhoto(blobSaved.photoPath, undefined, mock), jpeg);
  assert.equal(await installationCasePhotoExists(blobSaved.photoPath, undefined, mock), true);

  const missingPath = `${caseId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg`;
  assert.equal(await readInstallationCasePhoto(missingPath, undefined, mock), null);
  assert.equal(await installationCasePhotoExists(missingPath, undefined, mock), false);

  const beforeInvalid = mock.calls.length;
  assert.equal(await readInstallationCasePhoto('../outside.jpg', undefined, mock), null);
  assert.equal(await installationCasePhotoExists('https://example.private.blob.vercel-storage.com/x.jpg', undefined, mock), false);
  assert.equal(mock.calls.length, beforeInvalid);

  mock.fail = 'put';
  await assert.rejects(() => saveInstallationCasePhoto(caseId, png, undefined, mock), /blob-put-failed/);
  mock.fail = 'get';
  await assert.rejects(() => readInstallationCasePhoto(blobSaved.photoPath, undefined, mock), /blob-get-failed/);
  mock.fail = 'head';
  await assert.rejects(() => installationCasePhotoExists(blobSaved.photoPath, undefined, mock), /blob-head-failed/);
  mock.fail = null;
  await removeInstallationCasePhoto(blobSaved.photoPath, undefined, mock);
  assert.equal(await installationCasePhotoExists(blobSaved.photoPath, undefined, mock), false);

  console.log('installation-case-photo.check.js passed');
} finally {
  restore();
  await rm(work, { recursive: true, force: true });
}
