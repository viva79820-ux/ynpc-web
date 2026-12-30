import { applicableOfficeEquipmentFields } from './disclosure-fields.js';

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

export const NOTICE_ITEM_OFFICE = 'office';
export const NOTICE_ITEM_OTHER = 'other';

// 식별부호가 없으면 비울 수 있다는 고시 정의 안내를 따른다.
const OPTIONAL_DISCLOSURE_KEYS = new Set(['kcIdentifier']);

export function staffDisclosureFlags(input = {}) {
  return {
    kcTarget: input.kc === 'target',
    kcExempt: input.kc === 'exempt',
    energyGradeTarget: input.energy === 'yes',
    imported: input.imported === 'yes',
    parallelImport: input.parallelImport === 'yes',
    portable: input.portable === 'yes',
  };
}

export function visibleOfficeEquipmentValueFields(input = {}) {
  if (input.noticeItem !== NOTICE_ITEM_OFFICE) return [];
  return applicableOfficeEquipmentFields(staffDisclosureFlags(input)).filter((field) => {
    if (field.role !== 'value') return false;
    // 병행수입은 직원이 고르는 조건으로 받고, 수입자는 병행수입이 아니라고 확인된 뒤에만 보여 준다.
    if (field.key === 'parallelImport') return false;
    if (field.key === 'importer' && input.parallelImport !== 'no') return false;
    return true;
  });
}

function disclosureValues(input) {
  return input.disclosure && typeof input.disclosure === 'object' ? input.disclosure : {};
}

function officeNoticeComplete(input) {
  if (input.noticeItem !== NOTICE_ITEM_OFFICE) return false;
  if (input.imported !== 'yes' && input.imported !== 'no') return false;
  if (input.imported === 'yes' && input.parallelImport !== 'yes' && input.parallelImport !== 'no') {
    return false;
  }
  if (input.portable !== 'yes' && input.portable !== 'no') return false;
  const values = disclosureValues(input);
  return visibleOfficeEquipmentValueFields(input).every((field) => {
    if (OPTIONAL_DISCLOSURE_KEYS.has(field.key)) return true;
    return Boolean(text(values[field.key]));
  });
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
    r7: officeNoticeComplete(input),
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

function numberFieldKind(value, required) {
  const parsed = parseWholeNumber(value);
  if (parsed.status === 'empty') return required ? 'empty' : null;
  return parsed.status === 'ok' ? null : 'invalid';
}

function pushMissingItem(items, sectionId, field, kind) {
  const section = PRODUCT_SECTIONS.find(([id]) => id === sectionId);
  items.push({ sectionId, sectionLabel: section[1], field, kind });
}

// 판매 가능 조건은 productSectionChecks와 같고, 화면에 보여 줄 항목 이름만 나눈다.
export function missingProductItems(input = {}) {
  const items = [];
  const useOptions = Boolean(input.useOptions);
  const options = Array.isArray(input.options) ? input.options : [];
  const values = disclosureValues(input);

  if (!input.category) pushMissingItem(items, 'r1', '분류', 'empty');
  if (!text(input.name)) pushMissingItem(items, 'r1', '상품명', 'empty');

  const priceKind = numberFieldKind(input.price, true);
  if (priceKind) pushMissingItem(items, 'r2', '판매가', priceKind);
  if (!useOptions) {
    const stockKind = numberFieldKind(input.stock, true);
    if (stockKind) pushMissingItem(items, 'r2', '재고 수량', stockKind);
  } else {
    const optionStocksReady =
      options.length > 0 && options.every((row) => enteredWholeNumber(row?.stock) !== null);
    if (optionStocksReady && enteredWholeNumber(String(sumOptionStock(options))) === null) {
      pushMissingItem(items, 'r2', '옵션 재고 합계', 'invalid');
    }
  }

  if (useOptions) {
    if (!options.length) pushMissingItem(items, 'r3', '옵션 이름', 'empty');
    options.forEach((row, index) => {
      if (!text(row?.name)) pushMissingItem(items, 'r3', `옵션 ${index + 1} 이름`, 'empty');
      const stockKind = numberFieldKind(row?.stock, true);
      if (stockKind) pushMissingItem(items, 'r3', `옵션 ${index + 1} 재고`, stockKind);
      const extraKind = numberFieldKind(row?.extra, false);
      if (extraKind) pushMissingItem(items, 'r3', `옵션 ${index + 1} 추가 금액`, extraKind);
    });
  }

  if (!input.hasMainPhoto) pushMissingItem(items, 'r4', '대표 이미지', 'empty');
  if (!text(input.writeText) && !text(input.htmlText)) {
    pushMissingItem(items, 'r5', '상세페이지 내용', 'empty');
  }

  if (!input.condition) pushMissingItem(items, 'r6', '상품 상태', 'empty');
  if (input.kc !== 'nontarget' && input.kc !== 'exempt' && input.kc !== 'target') {
    pushMissingItem(items, 'r6', 'KC 인증', 'empty');
  } else if (input.kc === 'target' && !text(input.kcNo)) {
    pushMissingItem(items, 'r6', '인증 번호', 'empty');
  }
  if (input.energy !== 'no' && input.energy !== 'yes') {
    pushMissingItem(items, 'r6', '에너지소비효율등급', 'empty');
  } else if (input.energy === 'yes' && !text(input.energyGrade)) {
    pushMissingItem(items, 'r6', '등급', 'empty');
  }

  if (input.noticeItem !== NOTICE_ITEM_OFFICE) {
    pushMissingItem(items, 'r7', '고시 품목', 'empty');
  } else {
    if (input.imported !== 'yes' && input.imported !== 'no') {
      pushMissingItem(items, 'r7', '수입 여부', 'empty');
    }
    if (input.imported === 'yes' && input.parallelImport !== 'yes' && input.parallelImport !== 'no') {
      pushMissingItem(items, 'r7', '병행수입 여부', 'empty');
    }
    if (input.portable !== 'yes' && input.portable !== 'no') {
      pushMissingItem(items, 'r7', '휴대형 여부', 'empty');
    }
    visibleOfficeEquipmentValueFields(input).forEach((field) => {
      if (OPTIONAL_DISCLOSURE_KEYS.has(field.key)) return;
      if (!text(values[field.key])) pushMissingItem(items, 'r7', field.label, 'empty');
    });
  }

  if (!input.shipFee) {
    pushMissingItem(items, 'r8', '배송비', 'empty');
  } else if (input.shipFee === 'paid') {
    const shipKind = numberFieldKind(input.shipAmount, true);
    if (shipKind) pushMissingItem(items, 'r8', '배송비', shipKind);
    const islandKind = numberFieldKind(input.islandFee, false);
    if (islandKind) pushMissingItem(items, 'r8', '제주·도서산간 추가 배송비', islandKind);
  }
  if (!input.shipMethod) pushMissingItem(items, 'r8', '배송 방법', 'empty');
  const returnKind = numberFieldKind(input.returnFee, false);
  if (returnKind) pushMissingItem(items, 'r8', '반품 배송비', returnKind);
  const exchangeKind = numberFieldKind(input.exchangeFee, false);
  if (exchangeKind) pushMissingItem(items, 'r8', '교환 배송비', exchangeKind);

  if (!text(input.asPhone)) pushMissingItem(items, 'r9', 'A/S 전화번호', 'empty');
  if (!text(input.asGuide)) pushMissingItem(items, 'r9', 'A/S 안내', 'empty');
  return items;
}

// 고시 품목 미선택·미지원은 판매 시작 API가 이유를 돌려준다.
export function saleStartMissingItems(input = {}) {
  const items = missingProductItems(input);
  if (input.noticeItem === NOTICE_ITEM_OFFICE) return items;
  return items.filter((item) => item.sectionId !== 'r7');
}

export function validateProductDraft(input = {}) {
  const useOptions = Boolean(input.useOptions);
  const optionStock = sumOptionStock(input.options);
  const shownStock = useOptions ? String(optionStock) : String(input.stock ?? '');
  const checks = productSectionChecks(input);
  const missing = PRODUCT_SECTIONS.filter(([id]) => !checks[id]);
  const numberIssues = productNumberIssues(input);
  const missingItems = missingProductItems(input);
  return { checks, missing, optionStock, shownStock, numberIssues, missingItems };
}
