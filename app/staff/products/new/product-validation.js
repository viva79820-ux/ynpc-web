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

// JavaScript가 정수를 정확히 다루는 한도. DB 정수 형은 아직 정하지 않았다.
const MAX_WHOLE = '9007199254740991';
const GROUPED_WHOLE = /^(?:0|[1-9]\d{0,2}(?:,\d{3})+)$/;
const PLAIN_WHOLE = /^(?:0|[1-9]\d*)$/;

export function parseWholeNumber(value) {
  const raw = String(value ?? '').trim();
  if (raw === '') return { status: 'empty', value: null };
  if (!GROUPED_WHOLE.test(raw) && !PLAIN_WHOLE.test(raw)) {
    return { status: 'invalid', value: null };
  }
  const digitsOnly = raw.replaceAll(',', '');
  if (
    digitsOnly.length > MAX_WHOLE.length ||
    (digitsOnly.length === MAX_WHOLE.length && digitsOnly > MAX_WHOLE)
  ) {
    return { status: 'overflow', value: null };
  }
  return { status: 'ok', value: Number(digitsOnly) };
}

export function formatNumber(value) {
  const parsed = parseWholeNumber(value);
  if (parsed.status === 'ok') return parsed.value.toLocaleString('ko-KR');
  if (parsed.status === 'empty') return '';
  return String(value ?? '');
}

export function enteredWholeNumber(value) {
  const parsed = parseWholeNumber(value);
  return parsed.status === 'ok' ? parsed.value : null;
}

export function enteredDigits(value) {
  const n = enteredWholeNumber(value);
  return n === null ? null : String(n);
}

export function sumOptionStock(options) {
  return (Array.isArray(options) ? options : []).reduce((sum, row) => {
    const n = enteredWholeNumber(row?.stock);
    return n === null ? sum : sum + n;
  }, 0);
}

function text(value) {
  return String(value ?? '').trim();
}

function numberIssue(label, value, required) {
  const parsed = parseWholeNumber(value);
  if (parsed.status === 'empty') return required ? label : null;
  return parsed.status === 'ok' ? null : label;
}

export function productNumberIssues(input = {}) {
  const useOptions = Boolean(input.useOptions);
  const options = Array.isArray(input.options) ? input.options : [];
  const issues = [
    numberIssue('판매가', input.price, true),
    useOptions ? null : numberIssue('재고 수량', input.stock, true),
    input.shipFee === 'paid' ? numberIssue('배송비', input.shipAmount, true) : null,
    input.shipFee === 'paid' ? numberIssue('제주·도서산간 추가 배송비', input.islandFee, false) : null,
    numberIssue('반품 배송비', input.returnFee, false),
    numberIssue('교환 배송비', input.exchangeFee, false),
  ];
  if (useOptions) {
    options.forEach((row, index) => {
      issues.push(numberIssue(`옵션 ${index + 1} 추가 금액`, row?.extra, false));
      issues.push(numberIssue(`옵션 ${index + 1} 재고`, row?.stock, true));
    });
  }
  return [...new Set(issues.filter(Boolean))];
}

export function productSectionChecks(input = {}) {
  const useOptions = Boolean(input.useOptions);
  const options = Array.isArray(input.options) ? input.options : [];
  const shownStock = useOptions ? String(sumOptionStock(options)) : input.stock;
  const optionOk =
    !useOptions ||
    (options.length > 0 &&
      options.every(
        (row) =>
          text(row?.name) &&
          enteredWholeNumber(row?.stock) !== null &&
          (text(row?.extra) === '' || enteredWholeNumber(row?.extra) !== null),
      ));
  const notice = Array.isArray(input.notice) ? input.notice : [];

  return {
    r1: Boolean(input.category && text(input.name)),
    r2: enteredWholeNumber(input.price) !== null && enteredWholeNumber(shownStock) !== null,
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
        (input.shipFee === 'free' || enteredWholeNumber(input.shipAmount) !== null) &&
        (text(input.returnFee) === '' || enteredWholeNumber(input.returnFee) !== null) &&
        (text(input.exchangeFee) === '' || enteredWholeNumber(input.exchangeFee) !== null) &&
        (input.shipFee !== 'paid' ||
          text(input.islandFee) === '' ||
          enteredWholeNumber(input.islandFee) !== null),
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
  const numberIssues = productNumberIssues(input);
  return { checks, missing, optionStock, shownStock, numberIssues };
}
