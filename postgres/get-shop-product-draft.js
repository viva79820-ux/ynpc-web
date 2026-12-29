/** 직원 상품 초안 조회. 공개 상세와 운영 DB 연결은 하지 않는다. */

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');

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

const PRODUCT_SQL = `
select
  p.id,
  p.status,
  p.category,
  p.name,
  p.price_won,
  p.use_options,
  p.stock_qty,
  p.main_photo_ref,
  p.detail_mode,
  p.detail_write,
  p.detail_html,
  p.condition,
  p.model_name,
  p.brand,
  p.maker,
  p.origin,
  p.kc_status,
  p.kc_org,
  p.kc_no,
  p.energy_status,
  p.energy_grade,
  p.notice_item,
  p.imported,
  p.parallel_import,
  p.portable,
  p.notice_product_name,
  p.notice_model_name,
  p.notice_kc_mark,
  p.notice_kc_identifier,
  p.notice_kc_exempt,
  p.notice_rated_voltage,
  p.notice_power_consumption,
  p.notice_energy_grade,
  p.notice_release_year_month,
  p.notice_manufacturer,
  p.notice_importer,
  p.notice_parallel_import,
  p.notice_country,
  p.notice_size,
  p.notice_weight,
  p.notice_main_specs,
  p.notice_warranty,
  p.notice_as_manager_phone,
  p.ship_fee_type,
  p.ship_amount_won,
  p.island_fee_won,
  p.ship_method,
  p.ship_period,
  p.return_fee_won,
  p.exchange_fee_won,
  p.as_phone,
  p.as_guide,
  p.special_note
from public.shop_products p
where p.id = $1
`;

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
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

function wholeText(value) {
  if (value == null || value === '') return '';
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isSafeInteger(number) || number < 0) return '';
  return number.toLocaleString('ko-KR');
}

function disclosureFrom(row) {
  const disclosure = {};
  for (const [key, column] of Object.entries(DISCLOSURE_COLUMNS)) {
    disclosure[key] = text(row[column]);
  }
  return disclosure;
}

export function toStaffDraftForm(row, options = [], photos = []) {
  return {
    id: row.id,
    status: row.status,
    category: text(row.category),
    name: text(row.name),
    price: wholeText(row.price_won),
    stock: wholeText(row.stock_qty),
    useOptions: row.use_options === true,
    options: options.map((option) => ({
      name: text(option.name),
      extra: wholeText(option.extra_won),
      stock: wholeText(option.stock_qty),
    })),
    mainPhotoRef: text(row.main_photo_ref),
    extraPhotoRefs: photos.map((photo) => text(photo.photo_ref)).filter(Boolean),
    detailMode: row.detail_mode === 'html' ? 'html' : 'write',
    writeText: text(row.detail_write),
    htmlText: text(row.detail_html),
    condition: text(row.condition),
    model: text(row.model_name),
    brand: text(row.brand),
    maker: text(row.maker),
    origin: text(row.origin),
    kc: text(row.kc_status),
    kcOrg: text(row.kc_org),
    kcNo: text(row.kc_no),
    energy: text(row.energy_status),
    energyGrade: text(row.energy_grade),
    noticeItem: text(row.notice_item),
    imported: text(row.imported),
    parallelImport: text(row.parallel_import),
    portable: text(row.portable),
    disclosure: disclosureFrom(row),
    shipFee: text(row.ship_fee_type),
    shipAmount: wholeText(row.ship_amount_won),
    islandFee: wholeText(row.island_fee_won),
    shipPeriod: text(row.ship_period),
    shipMethod: text(row.ship_method),
    returnFee: wholeText(row.return_fee_won),
    exchangeFee: wholeText(row.exchange_fee_won),
    asPhone: text(row.as_phone),
    asGuide: text(row.as_guide),
    special: text(row.special_note),
  };
}

async function readStaffProductChildren(query, productId) {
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
  return { options, photos };
}

async function readStaffProductRow(query, productId) {
  const products = rowsOf(await query(PRODUCT_SQL, [productId]));
  return products[0] || null;
}

export async function getShopProductDraft(query, id) {
  if (typeof query !== 'function') fail('SHOP_DRAFT_INVALID', 'DB 실행기가 필요합니다.');
  const productId = String(id ?? '');
  if (!isUuid(productId)) fail('SHOP_DRAFT_INVALID', '상품 ID가 올바르지 않습니다.');

  const row = await readStaffProductRow(query, productId);
  if (!row || row.status !== 'draft') fail('SHOP_DRAFT_NOT_FOUND', '초안을 찾을 수 없습니다.');
  const { options, photos } = await readStaffProductChildren(query, productId);
  return toStaffDraftForm(row, options, photos);
}

export async function getShopProductForStaff(query, id) {
  if (typeof query !== 'function') fail('SHOP_DRAFT_INVALID', 'DB 실행기가 필요합니다.');
  const productId = String(id ?? '');
  if (!isUuid(productId)) fail('SHOP_DRAFT_INVALID', '상품 ID가 올바르지 않습니다.');

  const row = await readStaffProductRow(query, productId);
  if (!row || !['draft', 'on_sale', 'stopped'].includes(row.status)) {
    fail('SHOP_DRAFT_NOT_FOUND', '상품을 찾을 수 없습니다.');
  }
  const { options, photos } = await readStaffProductChildren(query, productId);
  return toStaffDraftForm(row, options, photos);
}
