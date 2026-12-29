import {
  handleShopSalesSettingsGet,
  handleShopSalesSettingsSave,
} from './handle-shop-sales-settings.js';
import { emptyShopSalesSettings, normalizeShopSalesSettings } from './shop-sales-settings.js';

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

const blockedPool = fakePool(async () => {
  throw new Error('blocked settings must not query');
});

const unauthGet = await handleShopSalesSettingsGet({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
});
record('unauthenticated get is 401', unauthGet.status === 401 && unauthGet.body?.ok === false);
record('unauthenticated get does not connect', blockedPool.connects() === 0);

const customerSave = await handleShopSalesSettingsSave({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
  input: { baseShipFee: '0' },
});
record('customer save is 403', customerSave.status === 403 && customerSave.body?.ok === false);
record('customer save does not connect', blockedPool.connects() === 0);

const empty = emptyShopSalesSettings();
record(
  'empty settings stay blank',
  empty.baseShipFee === '' && empty.islandFee === '' && empty.returnFee === '' && empty.exchangeFee === '',
);

const blank = normalizeShopSalesSettings({
  baseShipFee: '',
  islandFee: '',
  returnFee: '',
  exchangeFee: '0',
});
record('blank amount stays null', blank.baseShipFeeWon === null && blank.islandFeeWon === null);
record('zero amount stays zero', blank.exchangeFeeWon === '0' || blank.exchangeFeeWon === 0);

let invalidRejected = false;
try {
  normalizeShopSalesSettings({ baseShipFee: '1.5' });
} catch (error) {
  invalidRejected = error?.code === 'SHOP_SETTINGS_INVALID';
}
record('decimal amount is rejected', invalidRejected);

let negativeRejected = false;
try {
  normalizeShopSalesSettings({ returnFee: '-1' });
} catch (error) {
  negativeRejected = error?.code === 'SHOP_SETTINGS_INVALID';
}
record('negative amount is rejected', negativeRejected);

const statements = [];
const staffPool = fakePool(async (sql, params) => {
  statements.push({ sql: String(sql), params });
  if (String(sql).includes('insert into public.shop_sales_settings')) {
    return {
      rows: [
        {
          base_ship_fee_won: null,
          ship_method: '택배',
          ship_period: '2-3일',
          island_fee_won: '0',
          return_fee_won: null,
          exchange_fee_won: '2000',
          as_guide: '평일 문의',
        },
      ],
    };
  }
  if (String(sql).includes('from public.shop_sales_settings')) {
    return { rows: [] };
  }
  throw new Error(`unexpected sql ${sql}`);
});

const emptyGet = await handleShopSalesSettingsGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
});
record(
  'missing row loads empty settings',
  emptyGet.status === 200 && emptyGet.body?.settings?.baseShipFee === '' && emptyGet.body?.settings?.asGuide === '',
);

const saved = await handleShopSalesSettingsSave({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
  input: {
    baseShipFee: '',
    shipMethod: '택배',
    shipPeriod: '2-3일',
    islandFee: '0',
    returnFee: '',
    exchangeFee: '2,000',
    asGuide: '평일 문의',
  },
});
record(
  'staff save keeps blank and zero distinct',
  saved.status === 200 &&
    saved.body?.settings?.baseShipFee === '' &&
    saved.body?.settings?.islandFee === '0' &&
    saved.body?.settings?.returnFee === '' &&
    saved.body?.settings?.exchangeFee === '2,000',
);
record(
  'settings save does not write products',
  statements.every((item) => !item.sql.toLowerCase().includes('shop_products')),
);
record('staff save releases connection', staffPool.releases() === 2);

const invalidPool = fakePool(async () => {
  throw new Error('invalid amount must not query');
});
const invalidSave = await handleShopSalesSettingsSave({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidPool,
  headers: {},
  input: { baseShipFee: '1만원' },
});
record('invalid amount save is 400', invalidSave.status === 400 && invalidSave.body?.ok === false);
record('invalid amount save does not write', invalidPool.connects() === 1);
record('invalid amount save releases connection', invalidPool.releases() === 1);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
