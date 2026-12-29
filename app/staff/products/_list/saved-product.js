const CATEGORY_IDS = {
  조립PC: 'assembled',
  중고PC: 'used',
  주변기기: 'accessories',
};

const STATUS_LABELS = {
  draft: '임시저장',
  on_sale: '판매 중',
  stopped: '판매 중지',
};

function wholeOrNull(value) {
  if (value == null || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

function formatWon(value) {
  return value.toLocaleString('ko-KR') + '원';
}

function text(value) {
  return String(value || '').trim();
}

function staffSearchSpec(row) {
  return [text(row?.model_name), text(row?.notice_model_name), text(row?.notice_main_specs)]
    .filter(Boolean)
    .join(' ');
}

export function toStaffListProduct(row) {
  const priceWon = wholeOrNull(row?.price_won);
  const totalStock = wholeOrNull(row?.total_stock);
  const soldOut = row?.sold_out === true && totalStock === 0;
  const name = String(row?.name || '').trim();
  const categoryLabel = row?.category || '분류 미입력';

  return {
    key: row?.id,
    id: row?.id,
    status: row?.status,
    name: name || '이름 없음',
    category: CATEGORY_IDS[row?.category] || '',
    categoryLabel,
    spec: staffSearchSpec(row),
    statusLabel: STATUS_LABELS[row?.status] || '상태 미확인',
    priceLabel: priceWon == null ? '가격 미입력' : formatWon(priceWon),
    priceMissing: priceWon == null,
    totalStock,
    soldOut,
    stockLabel: soldOut
      ? '품절'
      : totalStock == null
        ? '재고 미입력'
        : `재고 ${totalStock.toLocaleString('ko-KR')}`,
    stockMissing: !soldOut && totalStock == null,
  };
}

export function savedStockMatches(product, stock) {
  if (stock === 'all') return true;
  if (stock === 'sold-out') return product.soldOut;
  if (stock === 'available') return product.totalStock != null && product.totalStock > 0;
  return false;
}

export function savedStatusMatches(product, status) {
  if (status === 'all') return true;
  return product.status === status;
}
