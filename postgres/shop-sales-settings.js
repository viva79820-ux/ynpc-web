/** 공통 판매 기준 저장·조회. 상품별 배송값은 바꾸지 않는다. */

import { parseDraftWholeNumber } from './save-shop-product-draft.js';

function fail(message) {
  const error = new Error(message);
  error.code = 'SHOP_SETTINGS_INVALID';
  throw error;
}

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

function text(value) {
  return String(value ?? '');
}

function emptyToNull(value) {
  const raw = text(value).trim();
  return raw === '' ? null : raw;
}

function oneOf(value, allowed, label) {
  const raw = emptyToNull(value);
  if (raw === null) return null;
  if (!allowed.includes(raw)) fail(`${label} 값이 올바르지 않습니다.`);
  return raw;
}

function parseAmount(value, label) {
  try {
    return parseDraftWholeNumber(value);
  } catch (error) {
    if (error?.code === 'SHOP_DRAFT_INVALID') fail(`${label}: ${error.message}`);
    throw error;
  }
}

function wholeText(value) {
  if (value == null || value === '') return '';
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isSafeInteger(number) || number < 0) return '';
  return number.toLocaleString('ko-KR');
}

export function emptyShopSalesSettings() {
  return {
    baseShipFee: '',
    shipMethod: '',
    shipPeriod: '',
    islandFee: '',
    returnFee: '',
    exchangeFee: '',
    asGuide: '',
  };
}

export function toStaffSalesSettings(row) {
  if (!row) return emptyShopSalesSettings();
  return {
    baseShipFee: wholeText(row.base_ship_fee_won),
    shipMethod: text(row.ship_method),
    shipPeriod: text(row.ship_period),
    islandFee: wholeText(row.island_fee_won),
    returnFee: wholeText(row.return_fee_won),
    exchangeFee: wholeText(row.exchange_fee_won),
    asGuide: text(row.as_guide),
  };
}

export function normalizeShopSalesSettings(input = {}) {
  return {
    baseShipFeeWon: parseAmount(input.baseShipFee, '기본 배송비'),
    shipMethod: oneOf(input.shipMethod, ['직접배송', '택배'], '배송 방법'),
    shipPeriod: text(input.shipPeriod),
    islandFeeWon: parseAmount(input.islandFee, '제주 및 도서산간 추가 배송비'),
    returnFeeWon: parseAmount(input.returnFee, '반품비'),
    exchangeFeeWon: parseAmount(input.exchangeFee, '교환비'),
    asGuide: text(input.asGuide),
  };
}

const SETTINGS_SQL = `
select
  base_ship_fee_won,
  ship_method,
  ship_period,
  island_fee_won,
  return_fee_won,
  exchange_fee_won,
  as_guide
from public.shop_sales_settings
where id = 1
`;

export async function getShopSalesSettings(query) {
  if (typeof query !== 'function') fail('DB 실행기가 필요합니다.');
  const rows = rowsOf(await query(SETTINGS_SQL));
  return toStaffSalesSettings(rows[0]);
}

export async function saveShopSalesSettings(query, input = {}) {
  if (typeof query !== 'function') fail('DB 실행기가 필요합니다.');
  const settings = normalizeShopSalesSettings(input);
  const saved = rowsOf(
    await query(
      `insert into public.shop_sales_settings (
         id,
         base_ship_fee_won,
         ship_method,
         ship_period,
         island_fee_won,
         return_fee_won,
         exchange_fee_won,
         as_guide,
         updated_at
       ) values (1, $1, $2, $3, $4, $5, $6, $7, now())
       on conflict (id) do update set
         base_ship_fee_won = excluded.base_ship_fee_won,
         ship_method = excluded.ship_method,
         ship_period = excluded.ship_period,
         island_fee_won = excluded.island_fee_won,
         return_fee_won = excluded.return_fee_won,
         exchange_fee_won = excluded.exchange_fee_won,
         as_guide = excluded.as_guide,
         updated_at = now()
       returning
         base_ship_fee_won,
         ship_method,
         ship_period,
         island_fee_won,
         return_fee_won,
         exchange_fee_won,
         as_guide`,
      [
        settings.baseShipFeeWon,
        settings.shipMethod,
        settings.shipPeriod,
        settings.islandFeeWon,
        settings.returnFeeWon,
        settings.exchangeFeeWon,
        settings.asGuide,
      ],
    ),
  );
  return toStaffSalesSettings(saved[0]);
}
