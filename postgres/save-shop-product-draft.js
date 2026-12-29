/** 상품 임시저장. 공개 API와 운영 DB 연결은 하지 않는다. */

import { sanitizeShopProductHtml } from './sanitize-shop-product-html.js';

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');
const MAX_WHOLE = '9007199254740991';
const GROUPED_WHOLE = /^(?:0|[1-9]\d{0,2}(?:,\d{3})+)$/;
const PLAIN_WHOLE = /^(?:0|[1-9]\d*)$/;

const DISCLOSURE_COLUMNS = {
  productName: 'notice_product_name',
  modelName: 'notice_model_name',
  kcMark: 'notice_kc_mark',
  kcIdentifier: 'notice_kc_identifier',
  kcExempt: 'notice_kc_exempt',
  ratedVoltage: 'notice_rated_voltage',
  powerConsumption: 'notice_power_consumption',
  energyGrade: 'notice_energy_grade',
  releaseYearMonth: 'notice_release_year_month',
  manufacturer: 'notice_manufacturer',
  importer: 'notice_importer',
  parallelImport: 'notice_parallel_import',
  countryOfManufacture: 'notice_country',
  size: 'notice_size',
  weight: 'notice_weight',
  mainSpecs: 'notice_main_specs',
  warranty: 'notice_warranty',
  asManagerPhone: 'notice_as_manager_phone',
};

export const PRODUCT_COLUMNS = [
  'status',
  'category',
  'name',
  'price_won',
  'use_options',
  'stock_qty',
  'main_photo_ref',
  'detail_mode',
  'detail_write',
  'detail_html',
  'condition',
  'model_name',
  'brand',
  'maker',
  'origin',
  'kc_status',
  'kc_org',
  'kc_no',
  'energy_status',
  'energy_grade',
  'notice_item',
  'imported',
  'parallel_import',
  'portable',
  ...Object.values(DISCLOSURE_COLUMNS),
  'ship_fee_type',
  'ship_amount_won',
  'island_fee_won',
  'ship_method',
  'ship_period',
  'return_fee_won',
  'exchange_fee_won',
  'as_phone',
  'as_guide',
  'special_note',
];

function fail(message) {
  const error = new Error(message);
  error.code = 'SHOP_DRAFT_INVALID';
  throw error;
}

export function rowsOf(result) {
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

// 직원 숫자 검증과 같다. 빈 값은 NULL, 0은 0. 소수·음수·범위 초과는 DB에 넣기 전에 거부한다.
export function parseDraftWholeNumber(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value < 0) fail('잘못된 숫자입니다.');
    if (value > Number(MAX_WHOLE)) fail('숫자 범위를 넘었습니다.');
    return value;
  }
  const raw = String(value).trim();
  if (raw === '') return null;
  if (!GROUPED_WHOLE.test(raw) && !PLAIN_WHOLE.test(raw)) fail('잘못된 숫자입니다.');
  const digitsOnly = raw.replaceAll(',', '');
  if (
    digitsOnly.length > MAX_WHOLE.length ||
    (digitsOnly.length === MAX_WHOLE.length && digitsOnly > MAX_WHOLE)
  ) {
    fail('숫자 범위를 넘었습니다.');
  }
  return digitsOnly;
}

function photoRef(value) {
  const raw = emptyToNull(value);
  return raw;
}

function disclosureValues(input) {
  const source = input.disclosure && typeof input.disclosure === 'object' ? input.disclosure : {};
  const values = {};
  for (const key of Object.keys(DISCLOSURE_COLUMNS)) {
    values[key] = text(source[key]);
  }
  return values;
}

function normalizeOptions(input) {
  if (!input.useOptions) return [];
  const rows = Array.isArray(input.options) ? input.options : [];
  return rows.map((row, index) => ({
    sortOrder: index,
    name: text(row?.name),
    extraWon: parseDraftWholeNumber(row?.extra),
    stockQty: parseDraftWholeNumber(row?.stock),
  }));
}

function normalizePhotos(input) {
  const refs = Array.isArray(input.extraPhotoRefs) ? input.extraPhotoRefs : [];
  const photos = [];
  const seen = new Set();
  for (const ref of refs) {
    const photo = photoRef(ref);
    if (!photo) continue;
    if (seen.has(photo)) fail('추가 사진 참조가 중복되었습니다.');
    seen.add(photo);
    photos.push(photo);
  }
  return photos;
}

export function normalizeShopProductDraft(input = {}) {
  const useOptions = Boolean(input.useOptions);
  const shipFee = oneOf(input.shipFee, ['free', 'paid'], '배송비');
  const name = text(input.name);
  if (name.length > 100) fail('상품명은 100자까지 저장합니다.');
  const id = input.id == null || input.id === '' ? null : String(input.id);
  if (id !== null && !isUuid(id)) fail('상품 ID가 올바르지 않습니다.');

  const disclosure = disclosureValues(input);
  return {
    id,
    category: oneOf(input.category, ['조립PC', '중고PC', '주변기기'], '판매 분류'),
    name,
    priceWon: parseDraftWholeNumber(input.price),
    useOptions,
    stockQty: useOptions ? null : parseDraftWholeNumber(input.stock),
    mainPhotoRef: photoRef(input.mainPhotoRef),
    detailMode: oneOf(input.detailMode, ['write', 'html'], '상세페이지 방식') || 'write',
    detailWrite: text(input.writeText),
    detailHtml: sanitizeShopProductHtml(input.htmlText),
    condition: oneOf(input.condition, ['new', 'used'], '상품 상태'),
    modelName: text(input.model),
    brand: text(input.brand),
    maker: text(input.maker),
    origin: text(input.origin),
    kcStatus: oneOf(input.kc, ['target', 'nontarget', 'exempt'], 'KC 인증'),
    kcOrg: text(input.kcOrg),
    kcNo: text(input.kcNo),
    energyStatus: oneOf(input.energy, ['yes', 'no'], '에너지소비효율등급'),
    energyGrade: text(input.energyGrade),
    noticeItem: oneOf(input.noticeItem, ['office', 'other'], '고시 품목'),
    imported: oneOf(input.imported, ['yes', 'no'], '수입 여부'),
    parallelImport: oneOf(input.parallelImport, ['yes', 'no'], '병행수입 여부'),
    portable: oneOf(input.portable, ['yes', 'no'], '휴대형 여부'),
    disclosure,
    shipFee,
    shipAmountWon: shipFee === 'free' ? null : parseDraftWholeNumber(input.shipAmount),
    islandFeeWon: shipFee === 'free' ? null : parseDraftWholeNumber(input.islandFee),
    shipMethod: oneOf(input.shipMethod, ['직접배송', '택배'], '배송 방법'),
    shipPeriod: text(input.shipPeriod),
    returnFeeWon: parseDraftWholeNumber(input.returnFee),
    exchangeFeeWon: parseDraftWholeNumber(input.exchangeFee),
    asPhone: text(input.asPhone),
    asGuide: text(input.asGuide),
    specialNote: text(input.special),
    options: normalizeOptions({ ...input, useOptions }),
    extraPhotoRefs: normalizePhotos(input),
  };
}

export function productParams(draft, status = 'draft') {
  return [
    status,
    draft.category,
    draft.name,
    draft.priceWon,
    draft.useOptions,
    draft.stockQty,
    draft.mainPhotoRef,
    draft.detailMode,
    draft.detailWrite,
    draft.detailHtml,
    draft.condition,
    draft.modelName,
    draft.brand,
    draft.maker,
    draft.origin,
    draft.kcStatus,
    draft.kcOrg,
    draft.kcNo,
    draft.energyStatus,
    draft.energyGrade,
    draft.noticeItem,
    draft.imported,
    draft.parallelImport,
    draft.portable,
    ...Object.keys(DISCLOSURE_COLUMNS).map((key) => draft.disclosure[key]),
    draft.shipFee,
    draft.shipAmountWon,
    draft.islandFeeWon,
    draft.shipMethod,
    draft.shipPeriod,
    draft.returnFeeWon,
    draft.exchangeFeeWon,
    draft.asPhone,
    draft.asGuide,
    draft.specialNote,
  ];
}

export async function replaceChildren(query, productId, draft) {
  await query('delete from public.shop_product_options where product_id = $1', [productId]);
  await query('delete from public.shop_product_photos where product_id = $1', [productId]);
  for (const option of draft.options) {
    await query(
      `insert into public.shop_product_options (product_id, sort_order, name, extra_won, stock_qty)
       values ($1, $2, $3, $4, $5)`,
      [productId, option.sortOrder, option.name, option.extraWon, option.stockQty],
    );
  }
  for (const [index, photo] of draft.extraPhotoRefs.entries()) {
    await query(
      `insert into public.shop_product_photos (product_id, sort_order, photo_ref)
       values ($1, $2, $3)`,
      [productId, index, photo],
    );
  }
}

export async function readSaved(query, productId) {
  const products = rowsOf(
    await query(
      `select p.id, p.status, p.name, p.price_won, p.stock_qty, p.use_options, s.total_stock, s.sold_out, p.sale_started_at
       from public.shop_products p
       join public.shop_product_stock s on s.id = p.id
       where p.id = $1`,
      [productId],
    ),
  );
  const options = rowsOf(
    await query(
      `select sort_order, name, extra_won, stock_qty
       from public.shop_product_options
       where product_id = $1
       order by sort_order, id`,
      [productId],
    ),
  );
  const photos = rowsOf(
    await query(
      `select sort_order, photo_ref
       from public.shop_product_photos
       where product_id = $1
       order by sort_order, id`,
      [productId],
    ),
  );
  return { ...products[0], options, photos };
}

export async function saveShopProductDraft(query, input = {}) {
  if (typeof query !== 'function') fail('DB 실행기가 필요합니다.');
  const draft = normalizeShopProductDraft(input);
  const values = productParams(draft);
  const placeholders = values.map((_, index) => `$${index + 1}`).join(', ');

  await query('BEGIN');
  try {
    let productId = draft.id;
    if (productId) {
      const existing = rowsOf(
        await query('select id, status from public.shop_products where id = $1 for update', [productId]),
      );
      if (!existing[0]) fail('저장할 상품이 없습니다.');
      if (existing[0].status !== 'draft') fail('임시저장은 초안 상품만 수정합니다.');
      await query('delete from public.shop_product_options where product_id = $1', [productId]);
      await query('delete from public.shop_product_photos where product_id = $1', [productId]);
      const sets = PRODUCT_COLUMNS.map((column, index) => `${column} = $${index + 2}`).join(', ');
      await query(`update public.shop_products set ${sets} where id = $1`, [productId, ...values]);
    } else {
      const inserted = rowsOf(
        await query(
          `insert into public.shop_products (${PRODUCT_COLUMNS.join(', ')})
           values (${placeholders})
           returning id`,
          values,
        ),
      );
      productId = inserted[0].id;
    }

    await replaceChildren(query, productId, draft);
    const saved = await readSaved(query, productId);
    await query('COMMIT');
    return saved;
  } catch (error) {
    try {
      await query('ROLLBACK');
    } catch {
      // 연결이 이미 끊긴 경우에는 원래 오류를 그대로 돌려준다.
    }
    throw error;
  }
}
