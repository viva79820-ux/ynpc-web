import { handleShopProductDraftGet } from './handle-shop-product-draft-get.js';
import { toStaffDraftForm } from './get-shop-product-draft.js';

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

const draftId = '11111111-1111-4111-8111-111111111111';
const mapped = toStaffDraftForm(
  {
    id: draftId,
    status: 'draft',
    category: '조립PC',
    name: '초안',
    price_won: '1250000',
    use_options: true,
    stock_qty: null,
    main_photo_ref: 'saved-main',
    detail_mode: 'html',
    detail_write: '',
    detail_html: '<p>상세</p>',
    condition: 'new',
    model_name: 'YN-1',
    brand: '영남컴퓨터',
    maker: '',
    origin: '',
    kc_status: 'target',
    kc_org: '기관',
    kc_no: 'ABC',
    energy_status: 'yes',
    energy_grade: '1',
    notice_item: 'office',
    imported: 'no',
    parallel_import: '',
    portable: 'no',
    notice_product_name: '본체',
    notice_model_name: 'YN-1',
    notice_kc_mark: '',
    notice_kc_identifier: '',
    notice_kc_exempt: '',
    notice_rated_voltage: '220V',
    notice_power_consumption: '',
    notice_energy_grade: '1',
    notice_release_year_month: '',
    notice_manufacturer: '',
    notice_importer: '',
    notice_parallel_import: '',
    notice_country: '',
    notice_size: '',
    notice_weight: '',
    notice_main_specs: '',
    notice_warranty: '',
    notice_as_manager_phone: '',
    ship_fee_type: 'paid',
    ship_amount_won: '3000',
    island_fee_won: '0',
    ship_method: '택배',
    ship_period: '3일',
    return_fee_won: '3000',
    exchange_fee_won: '6000',
    as_phone: '010-4788-2336',
    as_guide: '문의',
    special_note: '메모',
  },
  [{ name: '윈도우', extra_won: '0', stock_qty: '3' }],
  [{ photo_ref: 'saved-extra' }],
);
record('mapped price keeps grouped won', mapped.price === '1,250,000');
record('mapped option stock stays 3', mapped.options[0]?.stock === '3');
record('mapped html stays a string', mapped.htmlText === '<p>상세</p>');
record('mapped photo refs stay', mapped.mainPhotoRef === 'saved-main' && mapped.extraPhotoRefs[0] === 'saved-extra');
record('mapped disclosure stays', mapped.disclosure.productName === '본체');
record('mapped island 0 stays 0', mapped.islandFee === '0');

const blockedPool = fakePool(async () => {
  throw new Error('blocked draft get must not query');
});
const unauth = await handleShopProductDraftGet({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
  id: draftId,
});
record('unauthenticated draft get is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated draft get does not connect', blockedPool.connects() === 0);

const customer = await handleShopProductDraftGet({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
  id: draftId,
});
record('customer draft get is 403', customer.status === 403 && customer.body?.ok === false);
record('customer draft get does not connect', blockedPool.connects() === 0);

let queries = 0;
const staffPool = fakePool(async (sql) => {
  queries += 1;
  if (String(sql).includes('from public.shop_products')) {
    return {
      rows: [
        {
          id: draftId,
          status: 'draft',
          category: '조립PC',
          name: '초안',
          price_won: null,
          use_options: false,
          stock_qty: null,
          main_photo_ref: 'saved-main',
          detail_mode: 'html',
          detail_write: '직접',
          detail_html: '<p>초안 HTML</p>',
          condition: null,
          model_name: '',
          brand: '',
          maker: '',
          origin: '',
          kc_status: null,
          kc_org: '',
          kc_no: '',
          energy_status: null,
          energy_grade: '',
          notice_item: 'office',
          imported: 'no',
          parallel_import: null,
          portable: 'no',
          notice_product_name: '본체',
          notice_model_name: '',
          notice_kc_mark: '',
          notice_kc_identifier: '',
          notice_kc_exempt: '',
          notice_rated_voltage: '',
          notice_power_consumption: '',
          notice_energy_grade: '',
          notice_release_year_month: '',
          notice_manufacturer: '',
          notice_importer: '',
          notice_parallel_import: '',
          notice_country: '',
          notice_size: '',
          notice_weight: '',
          notice_main_specs: '',
          notice_warranty: '',
          notice_as_manager_phone: '',
          ship_fee_type: 'paid',
          ship_amount_won: 3000,
          island_fee_won: 0,
          ship_method: '직접배송',
          ship_period: '내일',
          return_fee_won: 3000,
          exchange_fee_won: 6000,
          as_phone: '010',
          as_guide: '안내',
          special_note: '특이',
        },
      ],
    };
  }
  if (String(sql).includes('shop_product_options')) {
    return { rows: [{ name: '옵션A', extra_won: 1000, stock_qty: 2 }] };
  }
  return { rows: [{ photo_ref: 'saved-extra' }] };
});
const staff = await handleShopProductDraftGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
  id: draftId,
});
record('staff draft get is 200', staff.status === 200 && staff.body?.ok === true);
record('staff draft get returns html string', staff.body?.draft?.htmlText === '<p>초안 HTML</p>');
record('staff draft get returns option', staff.body?.draft?.options?.[0]?.name === '옵션A');
record('staff draft get returns photo refs', staff.body?.draft?.mainPhotoRef === 'saved-main');
record('staff draft get releases connection', staffPool.releases() === 1);
record('staff draft get queried product children', queries === 3);

const missingPool = fakePool(async (sql) => {
  if (String(sql).includes('from public.shop_products')) return { rows: [] };
  return { rows: [] };
});
const missing = await handleShopProductDraftGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: missingPool,
  headers: {},
  id: draftId,
});
record('missing draft is 404', missing.status === 404 && missing.body?.ok === false);
record('missing draft releases connection', missingPool.releases() === 1);

const invalidPool = fakePool(async () => {
  throw new Error('invalid id must not query');
});
const invalid = await handleShopProductDraftGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidPool,
  headers: {},
  id: 'not-a-uuid',
});
record('invalid draft id is 400', invalid.status === 400 && invalid.body?.ok === false);
record('invalid draft id still releases connection', invalidPool.releases() === 1);

const salePool = fakePool(async (sql) => {
  if (String(sql).includes('from public.shop_products')) {
    return { rows: [{ id: draftId, status: 'on_sale' }] };
  }
  throw new Error('on_sale draft get must not read children');
});
const sale = await handleShopProductDraftGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: salePool,
  headers: {},
  id: draftId,
});
record('on_sale product is not a draft', sale.status === 404 && sale.body?.ok === false);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
