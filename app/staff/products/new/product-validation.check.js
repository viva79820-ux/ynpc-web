import {
  enteredDigits,
  formatNumber,
  missingProductSections,
  parseWholeNumber,
  sumOptionStock,
  validateProductDraft,
  visibleOfficeEquipmentValueFields,
} from './product-validation.js';

function officeDisclosure(overrides = {}) {
  return {
    productName: '검수 조립PC',
    modelName: 'YN-TEST',
    ratedVoltage: '220V',
    powerConsumption: '500W',
    releaseYearMonth: '2026-01',
    manufacturer: '확인 제조자',
    countryOfManufacture: '대한민국',
    size: '400x200x400mm',
    mainSpecs: '확인 사양',
    warranty: '확인 보증',
    asManagerPhone: '010-4788-2336',
    kcMark: '',
    kcIdentifier: '',
    kcExempt: '',
    energyGrade: '',
    importer: '',
    parallelImport: '',
    weight: '',
    ...overrides,
  };
}

function filled(overrides = {}) {
  const { disclosure: disclosureOverrides, ...rest } = overrides;
  return {
    category: '조립PC',
    name: '검수 조립PC',
    price: '1,250,000',
    stock: '2',
    useOptions: false,
    options: [{ name: '', extra: '0', stock: '0' }],
    hasMainPhoto: true,
    writeText: '상세 설명',
    htmlText: '',
    condition: 'new',
    kc: 'nontarget',
    kcNo: '',
    energy: 'no',
    energyGrade: '',
    noticeItem: 'office',
    imported: 'no',
    parallelImport: '',
    portable: 'no',
    disclosure: officeDisclosure(disclosureOverrides),
    shipFee: 'free',
    shipMethod: '직접배송',
    shipAmount: '3,000',
    islandFee: '',
    returnFee: '3,000',
    exchangeFee: '6,000',
    asPhone: '010-4788-2336',
    asGuide: 'A/S 필요 시 전화 문의 주시기 바랍니다.',
    ...rest,
  };
}

function assert(name, cond) {
  if (!cond) throw new Error(name);
}

assert('empty-price', enteredDigits('') === null);
assert('zero-price-digits', enteredDigits('0') === '0');
assert('empty-stock', enteredDigits('') === null);
assert('zero-stock-digits', enteredDigits('0') === '0');
assert('comma-price', enteredDigits('1,250,000') === '1250000');
assert('plain-price', enteredDigits('1250000') === '1250000');
assert('reject-negative', parseWholeNumber('-1').status === 'invalid');
assert('reject-decimal', parseWholeNumber('1.5').status === 'invalid');
assert('reject-mixed', parseWholeNumber('1만원').status === 'invalid');
assert('reject-bad-comma', parseWholeNumber('1,25').status === 'invalid');
assert('reject-overflow', parseWholeNumber('9007199254740992').status === 'overflow');
assert('keep-max-safe', parseWholeNumber('9007199254740991').status === 'ok');
assert('format-keeps-negative', formatNumber('-1') === '-1');
assert('format-keeps-decimal', formatNumber('1.5') === '1.5');
assert('format-keeps-mixed', formatNumber('1만원') === '1만원');
assert('format-comma', formatNumber('1250000') === '1,250,000');
assert('format-zero', formatNumber('0') === '0');
assert('format-empty', formatNumber('') === '');
assert('entered-negative-null', enteredDigits('-1') === null);
assert('entered-decimal-null', enteredDigits('1.5') === null);
assert('entered-mixed-null', enteredDigits('1만원') === null);

assert('option-sum', sumOptionStock([{ stock: '3' }, { stock: '5' }]) === 8);
assert('option-sum-zero', sumOptionStock([{ stock: '0' }, { stock: '0' }]) === 0);
assert('option-sum-comma', sumOptionStock([{ stock: '1,000' }, { stock: '5' }]) === 1005);
assert('option-sum-skips-invalid', sumOptionStock([{ stock: '-1' }, { stock: '5' }]) === 5);

const empty = missingProductSections({}).map(([, label]) => label);
assert(
  'empty-required',
  empty.join(',') ===
    '기본 정보,판매가와 재고,상품 사진,상세페이지,상품 주요정보,상품정보제공고시,배송·반품·교환,A/S와 특이사항',
);

assert('price-empty-missing', missingProductSections(filled({ price: '' })).some(([id]) => id === 'r2'));
assert('price-zero-ok', missingProductSections(filled({ price: '0' })).length === 0);
assert('price-comma-ok', missingProductSections(filled({ price: '1,250,000' })).length === 0);
assert('price-negative-missing', missingProductSections(filled({ price: '-1' })).some(([id]) => id === 'r2'));
assert('price-decimal-missing', missingProductSections(filled({ price: '1.5' })).some(([id]) => id === 'r2'));
assert('price-mixed-missing', missingProductSections(filled({ price: '1만원' })).some(([id]) => id === 'r2'));
assert(
  'price-overflow-missing',
  missingProductSections(filled({ price: '9007199254740992' })).some(([id]) => id === 'r2'),
);
assert('stock-empty-missing', missingProductSections(filled({ stock: '' })).some(([id]) => id === 'r2'));
assert('stock-zero-ok', missingProductSections(filled({ stock: '0' })).length === 0);
assert('stock-negative-missing', missingProductSections(filled({ stock: '-1' })).some(([id]) => id === 'r2'));
assert('stock-decimal-missing', missingProductSections(filled({ stock: '1.5' })).some(([id]) => id === 'r2'));

const optionDraft = validateProductDraft(
  filled({
    useOptions: true,
    stock: '',
    options: [
      { name: '윈도우 11 설치', extra: '0', stock: '3' },
      { name: '기본', extra: '0', stock: '5' },
    ],
  }),
);
assert('option-shown-stock', optionDraft.shownStock === '8');
assert('option-ready', optionDraft.missing.length === 0);
assert('option-number-ok', optionDraft.numberIssues.length === 0);
assert(
  'option-empty-stock-missing',
  missingProductSections(
    filled({
      useOptions: true,
      options: [{ name: '기본', extra: '0', stock: '' }],
    }),
  ).some(([id]) => id === 'r3'),
);
assert(
  'option-zero-stock-ok',
  missingProductSections(
    filled({
      useOptions: true,
      options: [{ name: '기본', extra: '0', stock: '0' }],
    }),
  ).length === 0,
);
assert(
  'option-negative-stock-missing',
  missingProductSections(
    filled({
      useOptions: true,
      options: [{ name: '기본', extra: '0', stock: '-1' }],
    }),
  ).some(([id]) => id === 'r3'),
);
assert(
  'option-decimal-extra-missing',
  missingProductSections(
    filled({
      useOptions: true,
      options: [{ name: '기본', extra: '1.5', stock: '1' }],
    }),
  ).some(([id]) => id === 'r3'),
);

assert(
  'kc-target-empty-no',
  missingProductSections(filled({ kc: 'target', kcNo: '', disclosure: { kcMark: 'KC 인증' } })).some(
    ([id]) => id === 'r6',
  ),
);
assert(
  'kc-target-with-no',
  missingProductSections(filled({ kc: 'target', kcNo: 'SU-TEST-001', disclosure: { kcMark: 'KC 인증' } })).length ===
    0,
);
assert('kc-nontarget-without-no', missingProductSections(filled({ kc: 'nontarget', kcNo: '' })).length === 0);
assert(
  'kc-exempt-without-no',
  missingProductSections(filled({ kc: 'exempt', kcNo: '', disclosure: { kcExempt: '면제 확인' } })).length === 0,
);
assert('kc-unknown', missingProductSections(filled({ kc: '' })).some(([id]) => id === 'r6'));

assert(
  'energy-yes-empty-grade',
  missingProductSections(filled({ energy: 'yes', energyGrade: '', disclosure: { energyGrade: '1등급' } })).some(
    ([id]) => id === 'r6',
  ),
);
assert(
  'energy-yes-with-grade',
  missingProductSections(filled({ energy: 'yes', energyGrade: '1등급', disclosure: { energyGrade: '1등급' } }))
    .length === 0,
);
assert('energy-no-without-grade', missingProductSections(filled({ energy: 'no', energyGrade: '' })).length === 0);
assert('energy-unknown', missingProductSections(filled({ energy: '' })).some(([id]) => id === 'r6'));

assert('notice-item-empty', missingProductSections(filled({ noticeItem: '' })).some(([id]) => id === 'r7'));
assert('notice-item-other', missingProductSections(filled({ noticeItem: 'other' })).some(([id]) => id === 'r7'));
assert(
  'notice-does-not-follow-sale-category',
  missingProductSections(filled({ category: '조립PC', noticeItem: '' })).some(([id]) => id === 'r7'),
);
assert('imported-unknown', missingProductSections(filled({ imported: '' })).some(([id]) => id === 'r7'));
assert('portable-unknown', missingProductSections(filled({ portable: '' })).some(([id]) => id === 'r7'));
assert(
  'imported-no-hides-importer',
  !visibleOfficeEquipmentValueFields(filled({ imported: 'no' })).some((field) => field.key === 'importer'),
);
assert(
  'imported-unknown-hides-importer',
  !visibleOfficeEquipmentValueFields(filled({ imported: '' })).some((field) => field.key === 'importer'),
);
assert(
  'imported-yes-parallel-unknown-hides-importer',
  missingProductSections(filled({ imported: 'yes', parallelImport: '' })).some(([id]) => id === 'r7') &&
    !visibleOfficeEquipmentValueFields(filled({ imported: 'yes', parallelImport: '' })).some(
      (field) => field.key === 'importer',
    ),
);
assert(
  'imported-yes-parallel-no-requires-importer',
  missingProductSections(filled({ imported: 'yes', parallelImport: 'no' })).some(([id]) => id === 'r7'),
);
assert(
  'imported-yes-parallel-no-with-importer',
  missingProductSections(
    filled({ imported: 'yes', parallelImport: 'no', disclosure: { importer: '확인 수입자' } }),
  ).length === 0,
);
assert(
  'parallel-yes-hides-importer',
  missingProductSections(filled({ imported: 'yes', parallelImport: 'yes' })).length === 0 &&
    !visibleOfficeEquipmentValueFields(filled({ imported: 'yes', parallelImport: 'yes' })).some(
      (field) => field.key === 'importer',
    ),
);
assert(
  'portable-yes-requires-weight',
  missingProductSections(filled({ portable: 'yes' })).some(([id]) => id === 'r7'),
);
assert(
  'portable-yes-with-weight',
  missingProductSections(filled({ portable: 'yes', disclosure: { weight: '1.2kg' } })).length === 0,
);
assert(
  'portable-no-hides-weight',
  !visibleOfficeEquipmentValueFields(filled({ portable: 'no' })).some((field) => field.key === 'weight'),
);
assert(
  'kc-unknown-hides-mark',
  !visibleOfficeEquipmentValueFields(filled({ kc: '' })).some((field) => field.key === 'kcMark'),
);
assert(
  'kc-nontarget-hides-mark',
  missingProductSections(filled({ kc: 'nontarget' })).length === 0 &&
    !visibleOfficeEquipmentValueFields(filled({ kc: 'nontarget' })).some((field) => field.key === 'kcMark'),
);
assert(
  'kc-target-requires-mark',
  missingProductSections(filled({ kc: 'target', kcNo: 'SU-TEST-001' })).some(([id]) => id === 'r7'),
);
assert(
  'kc-target-identifier-optional',
  missingProductSections(
    filled({ kc: 'target', kcNo: 'SU-TEST-001', disclosure: { kcMark: 'KC 인증', kcIdentifier: '' } }),
  ).length === 0,
);
assert(
  'kc-exempt-requires-fact',
  missingProductSections(filled({ kc: 'exempt' })).some(([id]) => id === 'r7'),
);
assert(
  'energy-no-hides-grade-field',
  !visibleOfficeEquipmentValueFields(filled({ energy: 'no' })).some((field) => field.key === 'energyGrade'),
);
assert(
  'energy-yes-requires-notice-grade',
  missingProductSections(filled({ energy: 'yes', energyGrade: '1등급' })).some(([id]) => id === 'r7'),
);
assert(
  'hidden-empty-values-do-not-block',
  missingProductSections(
    filled({
      disclosure: { importer: '', weight: '', kcMark: '', energyGrade: '' },
    }),
  ).length === 0,
);
assert(
  'missing-always-field',
  missingProductSections(filled({ disclosure: { productName: '' } })).some(([id]) => id === 'r7'),
);

assert(
  'paid-ship-empty-amount',
  missingProductSections(filled({ shipFee: 'paid', shipAmount: '' })).some(([id]) => id === 'r8'),
);
assert('paid-ship-zero-amount', missingProductSections(filled({ shipFee: 'paid', shipAmount: '0' })).length === 0);
assert(
  'paid-ship-comma-amount',
  missingProductSections(filled({ shipFee: 'paid', shipAmount: '3,000' })).length === 0,
);
assert(
  'paid-ship-negative-amount',
  missingProductSections(filled({ shipFee: 'paid', shipAmount: '-1' })).some(([id]) => id === 'r8'),
);
assert(
  'paid-ship-decimal-amount',
  missingProductSections(filled({ shipFee: 'paid', shipAmount: '1.5' })).some(([id]) => id === 'r8'),
);
assert(
  'paid-ship-mixed-amount',
  missingProductSections(filled({ shipFee: 'paid', shipAmount: '1만원' })).some(([id]) => id === 'r8'),
);
assert(
  'island-empty-ok',
  missingProductSections(filled({ shipFee: 'paid', islandFee: '' })).length === 0,
);
assert(
  'island-zero-ok',
  missingProductSections(filled({ shipFee: 'paid', islandFee: '0' })).length === 0,
);
assert(
  'island-negative-missing',
  missingProductSections(filled({ shipFee: 'paid', islandFee: '-1' })).some(([id]) => id === 'r8'),
);
assert(
  'return-negative-missing',
  missingProductSections(filled({ returnFee: '-1' })).some(([id]) => id === 'r8'),
);
assert(
  'exchange-mixed-missing',
  missingProductSections(filled({ exchangeFee: '1만원' })).some(([id]) => id === 'r8'),
);

const negativePrice = validateProductDraft(filled({ price: '-1' }));
assert('negative-price-issue', negativePrice.numberIssues.includes('판매가'));
const overflowShip = validateProductDraft(filled({ shipFee: 'paid', shipAmount: '9007199254740992' }));
assert('overflow-ship-issue', overflowShip.numberIssues.includes('배송비'));

console.log('product-validation.check.js passed');
