import assert from 'node:assert/strict';
import { getPublicShopProduct, isPublicShopProductId, listPublicShopProducts } from './public-shop-products.js';
import {
  detailProductFromPublicRow,
  listProductFromPublicRow,
  relatedProductsFromPublicRows,
  shopPhotoSrc,
} from '../app/shop/from-postgres.js';

let passed = 0;

function record(name, ok) {
  assert.equal(ok, true, name);
  passed += 1;
}

record('lowercase uuid is accepted', isPublicShopProductId('11111111-1111-4111-8111-111111111111'));
record('sample id is rejected', !isPublicShopProductId('sample-white-pc'));
record('uppercase uuid is rejected', !isPublicShopProductId('11111111-1111-4111-8111-11111111111A'));

let queried = 0;
const missing = await getPublicShopProduct(async () => {
  queried += 1;
  return { rows: [] };
}, 'sample-white-pc');
record('invalid id returns null', missing === null);
record('invalid id does not query', queried === 0);

const listed = await listPublicShopProducts(async (sql, params) => {
  record('list reads public view', sql.includes('public.public_shop_product_list'));
  record('list category param', params[0] === null);
  return {
    rows: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        category: '조립PC',
        name: '검수 조립PC',
        price_won: '1250000',
        sold_out: false,
      },
    ],
  };
});
record('list returns public rows', listed.length === 1);

const detail = await getPublicShopProduct(async (sql) => {
  if (sql.includes('public.public_shop_product_detail') && sql.includes('shop_product_options')) {
    return { rows: [{ id: 'opt-1', name: '윈도우 11 설치', extra_won: '0', stock_qty: '1' }] };
  }
  return {
    rows: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        category: '조립PC',
        name: '검수 조립PC',
        price_won: '1250000',
        sold_out: true,
        use_options: true,
        detail_mode: 'write',
        detail_write: '검수 상세',
        ship_fee_type: 'free',
        ship_method: '직접배송',
        as_phone: '010-4788-2336',
      },
    ],
  };
}, '11111111-1111-4111-8111-111111111111');
record('detail includes options', detail?.options?.length === 1);

const stopped = await getPublicShopProduct(async () => ({ rows: [] }), '22222222-2222-4222-8222-222222222222');
record('missing public detail is null', stopped === null);

const listItem = listProductFromPublicRow(listed[0]);
record('list price uses integer won', listItem.priceWon === 1250000 && listItem.price === '1,250,000원');
record('list photo url uses index 0', listItem.photoSrc === shopPhotoSrc(listItem.key));
record('list sold out stays false', listItem.soldOut === false);

const detailItem = detailProductFromPublicRow(detail);
record('detail price is integer', detailItem.price === 1250000);
record('detail sold out is shown', detailItem.soldOut === true);
record('detail keeps write text', detailItem.detailWrite === '검수 상세');
record('detail option extra is integer', detailItem.options[0].extra === 0);

const related = relatedProductsFromPublicRows(
  [
    listed[0],
    {
      id: '33333333-3333-4333-8333-333333333333',
      category: '주변기기',
      name: '검수 마우스',
      price_won: 19000,
      sold_out: false,
    },
  ],
  listed[0].id,
);
record('related excludes current product', related.length === 1 && related[0].shortName === '검수 마우스');

console.log('public-shop-products.check.js passed ' + passed);
