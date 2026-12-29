import { handleShopProductEdit } from './handle-shop-product-edit.js';
import { handleShopProductGet } from './handle-shop-product-get.js';

const results = [];

function record(name, ok) {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
}

function fakePool() {
  let connects = 0;
  return {
    connects: () => connects,
    async connect() {
      connects += 1;
      throw new Error('edit check must not borrow a connection');
    },
  };
}

const productId = '11111111-1111-4111-8111-111111111111';

const unauthGetPool = fakePool();
const unauthGet = await handleShopProductGet({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: unauthGetPool,
  headers: {},
  id: productId,
});
record('unauthenticated product get is 401', unauthGet.status === 401 && unauthGet.body?.ok === false);
record('unauthenticated product get does not connect', unauthGetPool.connects() === 0);

const customerGetPool = fakePool();
const customerGet = await handleShopProductGet({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: customerGetPool,
  headers: {},
  id: productId,
});
record('customer product get is 403', customerGet.status === 403 && customerGet.body?.ok === false);
record('customer product get does not connect', customerGetPool.connects() === 0);

const unauthEditPool = fakePool();
const unauthEdit = await handleShopProductEdit({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: unauthEditPool,
  headers: {},
  id: productId,
  input: { name: '수정' },
  photoExists: async () => true,
});
record('unauthenticated product edit is 401', unauthEdit.status === 401 && unauthEdit.body?.ok === false);
record('unauthenticated product edit does not connect', unauthEditPool.connects() === 0);

const customerEditPool = fakePool();
const customerEdit = await handleShopProductEdit({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: customerEditPool,
  headers: {},
  id: productId,
  input: { name: '수정' },
  photoExists: async () => true,
});
record('customer product edit is 403', customerEdit.status === 403 && customerEdit.body?.ok === false);
record('customer product edit does not connect', customerEditPool.connects() === 0);

let invalidReleases = 0;
const invalidGetPool = {
  async connect() {
    return {
      query: async () => {
        throw new Error('invalid id must not query');
      },
      release() {
        invalidReleases += 1;
      },
    };
  },
};
const invalidGet = await handleShopProductGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidGetPool,
  headers: {},
  id: 'not-a-uuid',
});
record('invalid product get id is 400', invalidGet.status === 400 && invalidGet.body?.ok === false);
record('invalid product get id still releases connection', invalidReleases === 1);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
