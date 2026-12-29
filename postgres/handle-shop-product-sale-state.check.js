import assert from 'node:assert/strict';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { handleShopProductSaleState } from './handle-shop-product-sale-state.js';
import { shopProductPhotoExists } from '../lib/shop-product-photo.js';

const productId = '11111111-1111-4111-8111-111111111111';
const photoRef = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp';
let passed = 0;

function record(name, ok) {
  assert.equal(ok, true, name);
  passed += 1;
}

function fakePool() {
  let connects = 0;
  return {
    connects: () => connects,
    async connect() {
      connects += 1;
      throw new Error('sale-state check must not borrow a connection');
    },
  };
}

const unauthPool = fakePool();
const unauth = await handleShopProductSaleState({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: unauthPool,
  headers: {},
  id: productId,
  nextStatus: 'on_sale',
  photoExists: async () => true,
});
record('unauthenticated start is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated start does not connect', unauthPool.connects() === 0);

const customerPool = fakePool();
const customer = await handleShopProductSaleState({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: customerPool,
  headers: {},
  id: productId,
  nextStatus: 'stopped',
});
record('customer stop is 403', customer.status === 403 && customer.body?.ok === false);
record('customer stop does not connect', customerPool.connects() === 0);

const customerStartPool = fakePool();
const customerStart = await handleShopProductSaleState({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: customerStartPool,
  headers: {},
  id: productId,
  nextStatus: 'on_sale',
  photoExists: async () => true,
});
record('customer start is 403', customerStart.status === 403 && customerStart.body?.ok === false);
record('customer start does not connect', customerStartPool.connects() === 0);

const invalidPool = fakePool();
const invalid = await handleShopProductSaleState({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidPool,
  headers: {},
  id: 'not-a-uuid',
  nextStatus: 'on_sale',
  photoExists: async () => true,
});
record('invalid id is 400', invalid.status === 400 && invalid.body?.ok === false);
record('invalid id does not connect', invalidPool.connects() === 0);

const missingPhotoPool = fakePool();
const missingPhoto = await handleShopProductSaleState({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: missingPhotoPool,
  headers: {},
  id: productId,
  nextStatus: 'on_sale',
});
record(
  'start without photo checker is 503',
  missingPhoto.status === 503 && missingPhoto.body?.ok === false,
);
record('start without photo checker does not connect', missingPhotoPool.connects() === 0);

const stopWithoutPhotoPool = fakePool();
const stopWithoutPhoto = await handleShopProductSaleState({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: stopWithoutPhotoPool,
  headers: {},
  id: productId,
  nextStatus: 'stopped',
});
record(
  'stop without photo checker still connects',
  stopWithoutPhoto.status === 500 && stopWithoutPhotoPool.connects() === 1,
);

const photoRoot = path.join(os.tmpdir(), `ynpc-shop-photo-check-${process.pid}`);
await mkdir(photoRoot, { recursive: true });
await writeFile(path.join(photoRoot, photoRef), Buffer.from('fake-photo'));
record('existing fake photo is found', await shopProductPhotoExists(photoRef, photoRoot));
record('missing fake photo is absent', !(await shopProductPhotoExists('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.webp', photoRoot)));
record('parent path is rejected', !(await shopProductPhotoExists('../main.webp', photoRoot)));
await rm(photoRoot, { recursive: true, force: true });

console.log(`handle-shop-product-sale-state.check.js passed ${passed}`);
