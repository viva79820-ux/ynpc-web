import { handleShopProductList } from './handle-shop-product-list.js';
import { toStaffListProduct, savedStockMatches, savedStatusMatches } from '../app/staff/products/_list/saved-product.js';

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

const draftMissing = toStaffListProduct({
  id: '11111111-1111-4111-8111-111111111111',
  status: 'draft',
  category: '조립PC',
  name: '미입력 초안',
  price_won: null,
  total_stock: null,
  sold_out: false,
});
record('draft status stays 임시저장', draftMissing.statusLabel === '임시저장');
record('missing price stays 가격 미입력', draftMissing.priceLabel === '가격 미입력');
record('missing stock stays 재고 미입력', draftMissing.stockLabel === '재고 미입력');
record('missing stock is not sold out', draftMissing.soldOut === false);
record('missing stock is not 재고 있음', savedStockMatches(draftMissing, 'available') === false);
record('missing stock is not 품절 filter', savedStockMatches(draftMissing, 'sold-out') === false);

const zeroPriceSoldOut = toStaffListProduct({
  id: '22222222-2222-4222-8222-222222222222',
  status: 'draft',
  category: '주변기기',
  name: '0원 초안',
  price_won: '0',
  total_stock: '0',
  sold_out: true,
});
record('zero price stays 0원', zeroPriceSoldOut.priceLabel === '0원');
record('zero stock stays 품절', zeroPriceSoldOut.stockLabel === '품절');
record('sold out matches 품절 filter', savedStockMatches(zeroPriceSoldOut, 'sold-out') === true);

const inStock = toStaffListProduct({
  id: '33333333-3333-4333-8333-333333333333',
  status: 'on_sale',
  category: '중고PC',
  name: '재고 있는 상품',
  price_won: 1250000,
  total_stock: 3,
  sold_out: false,
});
record('entered price uses won label', inStock.priceLabel === '1,250,000원');
record('entered stock shows quantity', inStock.stockLabel === '재고 3');
record('in-stock matches 재고 있음', savedStockMatches(inStock, 'available') === true);
record('saved inquiry filter stays empty', savedStockMatches(inStock, 'inquiry') === false);
record('draft matches 임시저장 filter', savedStatusMatches(draftMissing, 'draft') === true);
record('draft does not match 판매 중 filter', savedStatusMatches(draftMissing, 'on_sale') === false);
record('on_sale matches 판매 중 filter', savedStatusMatches(inStock, 'on_sale') === true);
record('all status filter keeps on_sale', savedStatusMatches(inStock, 'all') === true);

const stopped = toStaffListProduct({
  id: '44444444-4444-4444-8444-444444444444',
  status: 'stopped',
  category: '조립PC',
  name: '판매 중지 상품',
  price_won: 100000,
  total_stock: 1,
  sold_out: false,
});
record('stopped status stays 판매 중지', stopped.statusLabel === '판매 중지');
record('stopped matches 판매 중지 filter', savedStatusMatches(stopped, 'stopped') === true);
record('stopped does not match 임시저장 filter', savedStatusMatches(stopped, 'draft') === false);

let requireCalls = 0;
const blockedPool = fakePool(async () => {
  throw new Error('blocked list must not query');
});
const unauth = await handleShopProductList({
  requireStaff: async () => {
    requireCalls += 1;
    return { ok: false, status: 401 };
  },
  pool: blockedPool,
  headers: {},
});
record('unauthenticated list is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated list does not connect', blockedPool.connects() === 0);

const customer = await handleShopProductList({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
});
record('customer list is 403', customer.status === 403 && customer.body?.ok === false);
record('customer list does not connect', blockedPool.connects() === 0);

const staffPool = fakePool(async () => ({
  rows: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      status: 'draft',
      category: '조립PC',
      name: '미입력 초안',
      price_won: null,
      use_options: false,
      total_stock: null,
      sold_out: false,
      detail_html: '<p>숨김</p>',
    },
  ],
}));
const staff = await handleShopProductList({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
});
record('staff list is 200', staff.status === 200 && staff.body?.ok === true);
record('staff list returns saved row', staff.body?.products?.[0]?.name === '미입력 초안');
record('staff list omits HTML', staff.body?.products?.[0]?.detail_html === undefined);
record('staff list releases connection', staffPool.releases() === 1);
record('staff check ran', requireCalls === 1);

const emptyPool = fakePool(async () => ({ rows: [] }));
const empty = await handleShopProductList({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: emptyPool,
  headers: {},
});
record('empty staff list is 200 with no rows', empty.status === 200 && empty.body?.products?.length === 0);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
