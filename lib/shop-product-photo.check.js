import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  detectShopPhotoType,
  isShopPhotoRef,
  isShopPhotoStorageConfigured,
  readShopProductPhoto,
  saveShopProductPhoto,
} from './shop-product-photo.js';

const keys = ['YNPC_SHOP_PHOTO_DIR', 'VERCEL'];
const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

function restore() {
  for (const key of keys) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00]);
const html = Uint8Array.from(Buffer.from('<html>not-a-photo</html>'));

const work = await mkdtemp(path.join(tmpdir(), 'ynpc-shop-photo-'));

try {
  assert.equal(detectShopPhotoType(jpeg), 'jpg');
  assert.equal(detectShopPhotoType(png), 'png');
  assert.equal(detectShopPhotoType(webp), 'webp');
  assert.equal(detectShopPhotoType(gif), null);
  assert.equal(detectShopPhotoType(html), null);
  assert.equal(detectShopPhotoType(Uint8Array.from([0xff, 0xd8])), null);

  delete process.env.YNPC_SHOP_PHOTO_DIR;
  delete process.env.VERCEL;
  assert.equal(isShopPhotoStorageConfigured(), false);

  process.env.YNPC_SHOP_PHOTO_DIR = work;
  assert.equal(isShopPhotoStorageConfigured(), true);

  process.env.VERCEL = '1';
  assert.equal(isShopPhotoStorageConfigured(), false);
  delete process.env.VERCEL;

  const jpgSaved = await saveShopProductPhoto(jpeg, work);
  const pngSaved = await saveShopProductPhoto(png, work);
  const webpSaved = await saveShopProductPhoto(webp, work);
  assert.equal(isShopPhotoRef(jpgSaved.photoRef), true);
  assert.equal(jpgSaved.photoRef.endsWith('.jpg'), true);
  assert.equal(pngSaved.photoRef.endsWith('.png'), true);
  assert.equal(webpSaved.photoRef.endsWith('.webp'), true);
  assert.equal(jpgSaved.photoRef.includes('photo.jpg'), false);
  assert.deepEqual(new Uint8Array(await readFile(path.join(work, jpgSaved.photoRef))), jpeg);
  assert.deepEqual(await readShopProductPhoto(jpgSaved.photoRef, work), jpeg);
  assert.equal(await readShopProductPhoto('missing.jpg', work), null);
  assert.equal(await readShopProductPhoto('../outside.jpg', work), null);
  assert.equal(await readShopProductPhoto(jpgSaved.photoRef, path.join(work, 'missing-root')), null);

  await assert.rejects(() => saveShopProductPhoto(gif, work), { code: 'SHOP_PHOTO_INVALID' });

  const blocked = path.join(work, 'not-a-folder');
  await writeFile(blocked, 'blocked');
  await assert.rejects(() => saveShopProductPhoto(jpeg, blocked));

  console.log('shop-product-photo.check.js passed');
} finally {
  restore();
  await rm(work, { recursive: true, force: true });
}
