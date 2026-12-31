import { sanitizeShopProductHtml } from '../../postgres/sanitize-shop-product-html.js';
import { formatWon } from './_grid/products.js';
import { WHITE_PC } from './white-pc.js';

const CATEGORY_IDS = {
  조립PC: 'assembled',
  중고PC: 'used',
  주변기기: 'accessories',
};

export function shopPhotoSrc(id, index = 0) {
  return '/api/shop/products/' + id + '/photos/' + index;
}

function extraPhotoCount(value) {
  const count = typeof value === 'bigint' ? Number(value) : Number(value);
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
}

export function shopPhotoSrcs(id, extraCount) {
  const total = 1 + extraPhotoCount(extraCount);
  return Array.from({ length: total }, (_, index) => shopPhotoSrc(id, index));
}

function wholeNumber(value) {
  if (value == null || value === '') return null;
  const number = typeof value === 'bigint' ? Number(value) : Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

function text(value) {
  return String(value || '').trim();
}

function kcText(row) {
  if (row.kc_status === 'target') {
    return [text(row.notice_kc_mark) || text(row.kc_org), text(row.notice_kc_identifier) || text(row.kc_no)]
      .filter(Boolean)
      .join(' ');
  }
  if (row.kc_status === 'exempt') return text(row.notice_kc_exempt) || '면제';
  if (row.kc_status === 'nontarget') return '대상 아님';
  return '';
}

function shippingFeeText(row) {
  if (row.ship_fee_type === 'free') return '무료배송';
  const amount = wholeNumber(row.ship_amount_won);
  return amount == null ? '' : formatWon(amount);
}

export function listProductFromPublicRow(row) {
  const id = String(row.id);
  const priceWon = wholeNumber(row.price_won) ?? 0;
  const soldOut = Boolean(row.sold_out);
  const categoryLabel = text(row.category);
  return {
    key: id,
    href: '/shop/' + id,
    category: CATEGORY_IDS[categoryLabel] || 'all',
    categoryLabel,
    name: text(row.name),
    spec: '',
    priceWon,
    price: formatWon(priceWon),
    stock: soldOut ? '품절' : '재고 있음',
    soldOut,
    photo: text(row.name) + ' 상품 사진',
    photoSrc: shopPhotoSrc(id),
    recommended: false,
    isNew: false,
  };
}

export function detailProductFromPublicRow(row) {
  const id = String(row.id);
  const price = wholeNumber(row.price_won) ?? 0;
  const soldOut = Boolean(row.sold_out);
  const name = text(row.name);
  const writeText = row.detail_mode === 'html' ? '' : text(row.detail_write);
  const html = row.detail_mode === 'html' ? sanitizeShopProductHtml(row.detail_html) : '';
  const specs = [
    ['모델명', text(row.model_name)],
    ['브랜드', text(row.brand)],
    ['제조자', text(row.maker) || text(row.notice_manufacturer)],
    ['제조국', text(row.origin) || text(row.notice_country)],
    ['주요사양', text(row.notice_main_specs)],
  ].filter(([, value]) => value);

  return {
    id,
    category: text(row.category),
    shortName: name,
    name,
    price,
    soldOut,
    totalStock: wholeNumber(row.total_stock),
    hasPhoto: true,
    photoThumbs: extraPhotoCount(row.extra_photo_count) > 0,
    photoSrcs: shopPhotoSrcs(id, row.extra_photo_count),
    shippingFee: shippingFeeText(row),
    shippingMethod: text(row.ship_method),
    seller: '영남컴퓨터',
    asPhone: text(row.as_phone) || text(row.notice_as_manager_phone),
    photoAlt: name,
    photoNote: '',
    options: (row.options || []).map((option) => ({
      id: String(option.id),
      label: text(option.name),
      extra: wholeNumber(option.extra_won) ?? 0,
      stock: wholeNumber(option.stock_qty),
    })),
    detailTitle: name,
    detailLead: '',
    detailBand: '',
    detailAiNote: '',
    detailWrite: writeText,
    detailHtml: html,
    installTitle: '',
    installLead: '',
    installNote: '',
    licenseNote: '',
    specs,
    notice: [
      ['품명 및 모델명', [text(row.notice_product_name) || name, text(row.notice_model_name) || text(row.model_name)].filter(Boolean).join(' / ')],
      ['KC 인증 정보', kcText(row)],
      ['정격전압', text(row.notice_rated_voltage)],
      ['소비전력', text(row.notice_power_consumption)],
      ['에너지소비효율등급', text(row.notice_energy_grade) || text(row.energy_grade)],
      ['동일모델 출시년월', text(row.notice_release_year_month)],
      ['제조자', text(row.notice_manufacturer) || text(row.maker)],
      ['제조국', text(row.notice_country) || text(row.origin)],
      ['크기', text(row.notice_size)],
      ['무게', text(row.notice_weight)],
      ['주요사양', text(row.notice_main_specs)],
      ['품질보증기준', text(row.notice_warranty)],
      ['A/S 책임자와 전화번호', text(row.notice_as_manager_phone) || text(row.as_phone)],
    ].filter(([, value]) => value),
    policy: [
      ['배송비', shippingFeeText(row)],
      ['배송 방법', text(row.ship_method)],
      ['배송 기간', text(row.ship_period)],
      ['반품 배송비', wholeNumber(row.return_fee_won) == null ? '' : formatWon(wholeNumber(row.return_fee_won))],
      ['교환 배송비', wholeNumber(row.exchange_fee_won) == null ? '' : formatWon(wholeNumber(row.exchange_fee_won))],
      ['A/S 안내', text(row.as_guide)],
      ['특이사항', text(row.special_note)],
    ].filter(([, value]) => value),
    ...(soldOut
      ? {}
      : {
          depositTitle: WHITE_PC.depositTitle,
          depositAccount: WHITE_PC.depositAccount,
          depositNote: WHITE_PC.depositNote,
        }),
  };
}

export function relatedProductsFromPublicRows(rows, currentId) {
  const current = rows.find((row) => String(row.id) === currentId);
  const others = rows.filter((row) => String(row.id) !== currentId);
  const mapped = others.map((row) => {
    const item = listProductFromPublicRow(row);
    return {
      id: item.key,
      category: item.categoryLabel,
      shortName: item.name,
      price: item.priceWon,
      soldOut: item.soldOut,
      hasPhoto: true,
      photoSrc: item.photoSrc,
    };
  });
  if (!current) return mapped;
  const category = text(current.category);
  return [
    ...mapped.filter((item) => item.category === category),
    ...mapped.filter((item) => item.category !== category),
  ];
}
