export const PRODUCT_SECTIONS = [
  ['r1', '기본 정보'],
  ['r2', '판매가와 재고'],
  ['r3', '옵션'],
  ['r4', '상품 사진'],
  ['r5', '상세페이지'],
  ['r6', '상품 주요정보'],
  ['r7', '상품정보제공고시'],
  ['r8', '배송·반품·교환'],
  ['r9', 'A/S와 특이사항'],
];

export function digits(value) {
  return String(value ?? '').replace(/\D/g, '');
}

export function formatNumber(value) {
  const d = digits(value);
  return d ? Number(d).toLocaleString('ko-KR') : '';
}

export function enteredDigits(value) {
  const d = digits(value);
  return d === '' ? null : d;
}

export function sumOptionStock(options) {
  return (Array.isArray(options) ? options : []).reduce(
    (sum, row) => sum + (Number(digits(row?.stock)) || 0),
    0,
  );
}

function text(value) {
  return String(value ?? '').trim();
}

export function productSectionChecks(input = {}) {
  const useOptions = Boolean(input.useOptions);
  const options = Array.isArray(input.options) ? input.options : [];
  const shownStock = useOptions ? String(sumOptionStock(options)) : input.stock;
  const optionOk =
    !useOptions ||
    (options.length > 0 &&
      options.every((row) => text(row?.name) && enteredDigits(row?.stock) !== null));
  const notice = Array.isArray(input.notice) ? input.notice : [];

  return {
    r1: Boolean(input.category && text(input.name)),
    r2: enteredDigits(input.price) !== null && enteredDigits(shownStock) !== null,
    r3: optionOk,
    r4: Boolean(input.hasMainPhoto),
    r5: Boolean(text(input.writeText) || text(input.htmlText)),
    r6: Boolean(
      input.condition &&
        (input.kc === 'nontarget' ||
          input.kc === 'exempt' ||
          (input.kc === 'target' && text(input.kcNo))) &&
        (input.energy === 'no' || (input.energy === 'yes' && text(input.energyGrade))),
    ),
    r7: notice.length > 0 && notice.every((value) => text(value)),
    r8: Boolean(
      input.shipFee &&
        input.shipMethod &&
        (input.shipFee === 'free' || enteredDigits(input.shipAmount) !== null),
    ),
    r9: Boolean(text(input.asPhone) && text(input.asGuide)),
  };
}

export function missingProductSections(input) {
  const checks = productSectionChecks(input);
  return PRODUCT_SECTIONS.filter(([id]) => !checks[id]);
}

export function validateProductDraft(input = {}) {
  const useOptions = Boolean(input.useOptions);
  const optionStock = sumOptionStock(input.options);
  const shownStock = useOptions ? String(optionStock) : String(input.stock ?? '');
  const checks = productSectionChecks(input);
  const missing = PRODUCT_SECTIONS.filter(([id]) => !checks[id]);
  return { checks, missing, optionStock, shownStock };
}
