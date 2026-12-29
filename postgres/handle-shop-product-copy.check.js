import { handleShopProductCopy } from './handle-shop-product-copy.js';

const results = [];

function record(name, ok) {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
}

function fakePool(queryImpl) {
  let connects = 0;
  let releases = 0;
  return {
    connects: () => connects,
    releases: () => releases,
    async connect() {
      connects += 1;
      return {
        query: queryImpl,
        release() {
          releases += 1;
        },
      };
    },
  };
}

const sourceId = '11111111-1111-4111-8111-111111111111';
const copyId = '22222222-2222-4222-8222-222222222222';

const blockedPool = fakePool(async () => {
  throw new Error('blocked copy must not query');
});
const unauth = await handleShopProductCopy({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
  id: sourceId,
});
record('unauthenticated copy is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated copy does not connect', blockedPool.connects() === 0);

const customer = await handleShopProductCopy({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
  id: sourceId,
});
record('customer copy is 403', customer.status === 403 && customer.body?.ok === false);
record('customer copy does not connect', blockedPool.connects() === 0);

const invalidPool = fakePool(async () => {
  throw new Error('invalid id must not query');
});
const invalid = await handleShopProductCopy({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidPool,
  headers: {},
  id: 'not-a-uuid',
});
record('invalid copy id is 400', invalid.status === 400 && invalid.body?.ok === false);
record('invalid copy id does not connect', invalidPool.connects() === 0);

const statements = [];
const staffPool = fakePool(async (sql, params) => {
  statements.push({ sql: String(sql), params });
  if (String(sql).includes('for update')) {
    return { rows: [{ id: sourceId, status: 'on_sale' }] };
  }
  if (String(sql).includes('insert into public.shop_products')) {
    return { rows: [{ id: copyId, status: 'draft', stock_qty: null, use_options: true }] };
  }
  if (String(sql).includes('shop_product_stock')) {
    return {
      rows: [
        {
          id: copyId,
          status: 'draft',
          price_won: 1250000,
          stock_qty: null,
          use_options: true,
          total_stock: null,
          sold_out: false,
        },
      ],
    };
  }
  return { rows: [] };
});
const staff = await handleShopProductCopy({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
  id: sourceId,
});
record('staff copy is 200', staff.status === 200 && staff.body?.ok === true);
record('staff copy returns new id', staff.body?.product?.id === copyId);
record('staff copy stays draft', staff.body?.product?.status === 'draft');
record('staff copy leaves stock empty', staff.body?.product?.stock_qty == null && staff.body?.product?.total_stock == null);
record('staff copy releases connection', staffPool.releases() === 1);
record(
  'copy insert keeps draft and empty product stock',
  statements.some(
    (item) =>
      item.sql.includes('insert into public.shop_products') &&
      item.sql.includes("'draft'") &&
      item.sql.includes('stock_qty') &&
      item.sql.includes('null'),
  ),
);
record(
  'copy insert leaves option stock empty',
  statements.some(
    (item) =>
      item.sql.includes('insert into public.shop_product_options') &&
      item.sql.includes('null') &&
      item.params?.[0] === sourceId &&
      item.params?.[1] === copyId,
  ),
);
record(
  'copy insert keeps photo refs',
  statements.some(
    (item) =>
      item.sql.includes('insert into public.shop_product_photos') &&
      item.params?.[0] === sourceId &&
      item.params?.[1] === copyId,
  ),
);
record(
  'copy does not update original product',
  statements.every((item) => !item.sql.toLowerCase().includes('update public.shop_products')),
);

const missingPool = fakePool(async (sql) => {
  if (String(sql).includes('for update')) return { rows: [] };
  return { rows: [] };
});
const missing = await handleShopProductCopy({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: missingPool,
  headers: {},
  id: sourceId,
});
record('missing copy source is 404', missing.status === 404 && missing.body?.ok === false);
record('missing copy source releases connection', missingPool.releases() === 1);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
