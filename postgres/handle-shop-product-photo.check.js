import assert from 'node:assert/strict';
import { handlePublicShopProductPhoto } from './handle-shop-product-photo.js';

const id = '11111111-1111-4111-8111-111111111111';
const cover = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg';
const extra = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png';
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47]);

function request(path, method = 'GET') {
  return new Request(`http://localhost${path}`, { method });
}

async function readPhoto(photoRef) {
  if (photoRef === cover) return jpeg;
  if (photoRef === extra) return png;
  return null;
}

function queryFor(rowsByKey) {
  return async (_sql, params) => {
    const key = `${params[0]}:${params[1]}`;
    return { rows: rowsByKey[key] || [] };
  };
}

const onSale = queryFor({
  [`${id}:0`]: [{ photo_ref: cover }],
  [`${id}:1`]: [{ photo_ref: extra }],
});

{
  const response = await handlePublicShopProductPhoto(
    onSale,
    readPhoto,
    request(`/api/shop/products/${id}/photos/0`),
    id,
    '0',
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), jpeg);
}

{
  const response = await handlePublicShopProductPhoto(
    onSale,
    readPhoto,
    request(`/api/shop/products/${id}/photos/1`),
    id,
    '1',
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), png);
}

{
  const response = await handlePublicShopProductPhoto(
    queryFor({}),
    readPhoto,
    request(`/api/shop/products/${id}/photos/0`),
    id,
    '0',
  );
  assert.equal(response.status, 404);
}

{
  const response = await handlePublicShopProductPhoto(
    onSale,
    async () => null,
    request(`/api/shop/products/${id}/photos/0`),
    id,
    '0',
  );
  assert.equal(response.status, 404);
}

{
  const response = await handlePublicShopProductPhoto(
    onSale,
    readPhoto,
    request(`/api/shop/products/${id}/photos/0?path=${cover}`),
    id,
    '0',
  );
  assert.equal(response.status, 400);
}

{
  const response = await handlePublicShopProductPhoto(
    onSale,
    readPhoto,
    request('/api/shop/products/not-a-uuid/photos/0'),
    'not-a-uuid',
    '0',
  );
  assert.equal(response.status, 400);
}

{
  const response = await handlePublicShopProductPhoto(
    onSale,
    readPhoto,
    request(`/api/shop/products/${id}/photos/01`),
    id,
    '01',
  );
  assert.equal(response.status, 400);
}

{
  const response = await handlePublicShopProductPhoto(
    onSale,
    readPhoto,
    request(`/api/shop/products/${id}/photos/0`, 'POST'),
    id,
    '0',
  );
  assert.equal(response.status, 400);
}

{
  const response = await handlePublicShopProductPhoto(
    async () => {
      throw new Error('secret-db-error');
    },
    readPhoto,
    request(`/api/shop/products/${id}/photos/0`),
    id,
    '0',
  );
  assert.equal(response.status, 500);
  const body = await response.json();
  assert.equal(JSON.stringify(body).includes('secret-db-error'), false);
}

console.log('handle-shop-product-photo.check.js passed');
