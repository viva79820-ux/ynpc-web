import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  detectShopPhotoType,
  isShopPhotoBlobConfigured,
  isShopPhotoRef,
  isShopPhotoStorageConfigured,
  readShopProductPhoto,
  saveShopProductPhoto,
  shopProductPhotoExists,
} from './shop-product-photo.js';

const keys = [
  'YNPC_SHOP_PHOTO_DIR',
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
  };
}

const work = await mkdtemp(path.join(tmpdir(), 'ynpc-shop-photo-'));

try {
  clearPhotoEnv();

  assert.equal(detectShopPhotoType(jpeg), 'jpg');
  assert.equal(detectShopPhotoType(png), 'png');
  assert.equal(detectShopPhotoType(webp), 'webp');
  assert.equal(detectShopPhotoType(gif), null);
  assert.equal(detectShopPhotoType(html), null);
  assert.equal(detectShopPhotoType(Uint8Array.from([0xff, 0xd8])), null);

  assert.equal(isShopPhotoStorageConfigured(), false);
  assert.equal(isShopPhotoBlobConfigured(), false);

  process.env.YNPC_SHOP_PHOTO_DIR = work;
  assert.equal(isShopPhotoStorageConfigured(), true);

  process.env.VERCEL = '1';
  assert.equal(isShopPhotoStorageConfigured(), false);

  process.env.BLOB_READ_WRITE_TOKEN = 'test-token';
  assert.equal(isShopPhotoBlobConfigured(), true);
  assert.equal(isShopPhotoStorageConfigured(), true);
  clearPhotoEnv();

  process.env.BLOB_STORE_ID = 'store_test';
  process.env.VERCEL_OIDC_TOKEN = 'oidc-test';
  process.env.VERCEL = '1';
  assert.equal(isShopPhotoBlobConfigured(), true);
  assert.equal(isShopPhotoStorageConfigured(), true);
  clearPhotoEnv();

  process.env.YNPC_SHOP_PHOTO_DIR = work;
  const jpgSaved = await saveShopProductPhoto(jpeg, work);
  const pngSaved = await saveShopProductPhoto(png, work);
  const webpSaved = await saveShopProductPhoto(webp, work);
  assert.equal(isShopPhotoRef(jpgSaved.photoRef), true);
  assert.equal(jpgSaved.photoRef.endsWith('.jpg'), true);
  assert.equal(pngSaved.photoRef.endsWith('.png'), true);
  assert.equal(webpSaved.photoRef.endsWith('.webp'), true);
  assert.equal(jpgSaved.photoRef.includes('photo.jpg'), false);
  assert.equal('url' in jpgSaved, false);
  assert.deepEqual(new Uint8Array(await readFile(path.join(work, jpgSaved.photoRef))), jpeg);
  assert.deepEqual(await readShopProductPhoto(jpgSaved.photoRef, work), jpeg);
  assert.equal(await shopProductPhotoExists(jpgSaved.photoRef, work), true);
  assert.equal(await readShopProductPhoto('missing.jpg', work), null);
  assert.equal(await shopProductPhotoExists('missing.jpg', work), false);
  assert.equal(await readShopProductPhoto('../outside.jpg', work), null);
  assert.equal(await shopProductPhotoExists('../outside.jpg', work), false);
  assert.equal(await readShopProductPhoto(jpgSaved.photoRef, path.join(work, 'missing-root')), null);

  await assert.rejects(() => saveShopProductPhoto(gif, work), { code: 'SHOP_PHOTO_INVALID' });

  const blocked = path.join(work, 'not-a-folder');
  await writeFile(blocked, 'blocked');
  await assert.rejects(() => saveShopProductPhoto(jpeg, blocked));

  const mock = createMockBlob();
  const blobSaved = await saveShopProductPhoto(jpeg, undefined, mock);
  assert.equal(isShopPhotoRef(blobSaved.photoRef), true);
  assert.equal(blobSaved.photoRef.endsWith('.jpg'), true);
  assert.equal('url' in blobSaved, false);
  assert.equal(JSON.stringify(blobSaved).includes('blob.vercel-storage.com'), false);
  assert.equal(mock.calls[0].pathname, `shop-products/${blobSaved.photoRef}`);
  assert.deepEqual(await readShopProductPhoto(blobSaved.photoRef, undefined, mock), jpeg);
  assert.equal(await shopProductPhotoExists(blobSaved.photoRef, undefined, mock), true);

  const missingRef = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg';
  assert.equal(await readShopProductPhoto(missingRef, undefined, mock), null);
  assert.equal(await shopProductPhotoExists(missingRef, undefined, mock), false);

  const beforeInvalid = mock.calls.length;
  assert.equal(await readShopProductPhoto('../outside.jpg', undefined, mock), null);
  assert.equal(await shopProductPhotoExists('https://example.private.blob.vercel-storage.com/x.jpg', undefined, mock), false);
  assert.equal(mock.calls.length, beforeInvalid);

  mock.fail = 'put';
  await assert.rejects(() => saveShopProductPhoto(png, undefined, mock), /blob-put-failed/);
  mock.fail = 'get';
  await assert.rejects(() => readShopProductPhoto(blobSaved.photoRef, undefined, mock), /blob-get-failed/);
  mock.fail = 'head';
  await assert.rejects(() => shopProductPhotoExists(blobSaved.photoRef, undefined, mock), /blob-head-failed/);

  console.log('shop-product-photo.check.js passed');
} finally {
  restore();
  await rm(work, { recursive: true, force: true });
}
