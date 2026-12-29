import { handleStaffShopProductPhoto } from './handle-shop-product-staff-photo.js';

const results = [];
const id = '11111111-1111-4111-8111-111111111111';
const cover = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg';
const extra = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png';
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47]);

function record(name, ok) {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
}

function request(path, method = 'GET') {
  return new Request(`http://localhost${path}`, { method });
}

function fakePool(queryImpl) {
  let connects = 0;
  return {
    connects: () => connects,
    async connect() {
      connects += 1;
      return {
        query: queryImpl,
        release() {},
      };
    },
  };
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

const staffPhotos = queryFor({
  [`${id}:0`]: [{ photo_ref: cover }],
  [`${id}:1`]: [{ photo_ref: extra }],
});

const blockedPool = fakePool(async () => {
  throw new Error('blocked photo get must not query');
});

const unauth = await handleStaffShopProductPhoto({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
  readPhoto,
  request: request(`/api/staff/products/${id}/photos/0`),
  id,
  index: '0',
});
record('unauthenticated photo get is 401', unauth.status === 401);
record('unauthenticated photo get does not connect', blockedPool.connects() === 0);

const customer = await handleStaffShopProductPhoto({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
  readPhoto,
  request: request(`/api/staff/products/${id}/photos/0`),
  id,
  index: '0',
});
record('customer photo get is 403', customer.status === 403);
record('customer photo get does not connect', blockedPool.connects() === 0);

const staffPool = fakePool(staffPhotos);
const staffCover = await handleStaffShopProductPhoto({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
  readPhoto,
  request: request(`/api/staff/products/${id}/photos/0`),
  id,
  index: '0',
});
record('staff draft cover photo get is 200', staffCover.status === 200);
record('staff cover photo type is jpeg', staffCover.headers.get('content-type') === 'image/jpeg');
record(
  'staff cover photo bytes match',
  Buffer.from(await staffCover.arrayBuffer()).equals(Buffer.from(jpeg)),
);

const staffExtra = await handleStaffShopProductPhoto({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: fakePool(staffPhotos),
  headers: {},
  readPhoto,
  request: request(`/api/staff/products/${id}/photos/1`),
  id,
  index: '1',
});
record('staff extra photo get is 200', staffExtra.status === 200);
record('staff extra photo type is png', staffExtra.headers.get('content-type') === 'image/png');

const missing = await handleStaffShopProductPhoto({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: fakePool(staffPhotos),
  headers: {},
  readPhoto: async () => null,
  request: request(`/api/staff/products/${id}/photos/0`),
  id,
  index: '0',
});
record('missing photo file is 404', missing.status === 404);

const missingIndex = await handleStaffShopProductPhoto({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: fakePool(queryFor({})),
  headers: {},
  readPhoto,
  request: request(`/api/staff/products/${id}/photos/2`),
  id,
  index: '2',
});
record('missing photo index is 404', missingIndex.status === 404);

const pathQuery = await handleStaffShopProductPhoto({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: fakePool(staffPhotos),
  headers: {},
  readPhoto,
  request: request(`/api/staff/products/${id}/photos/0?path=${cover}`),
  id,
  index: '0',
});
record('path query is 400', pathQuery.status === 400);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
