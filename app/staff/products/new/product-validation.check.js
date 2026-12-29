import {
  enteredDigits,
  formatNumber,
  missingProductSections,
  parseWholeNumber,
  sumOptionStock,
  validateProductDraft,
} from './product-validation.js';

function filled(overrides = {}) {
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
    notice: Array.from({ length: 10 }, () => '확인값'),
    shipFee: 'free',
    shipMethod: '직접배송',
    shipAmount: '3,000',
    islandFee: '',
    returnFee: '3,000',
    exchangeFee: '6,000',
    asPhone: '010-4788-2336',
    asGuide: 'A/S 필요 시 전화 문의 주시기 바랍니다.',
    ...overrides,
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
  missingProductSections(filled({ kc: 'target', kcNo: '' })).some(([id]) => id === 'r6'),
);
assert('kc-target-with-no', missingProductSections(filled({ kc: 'target', kcNo: 'SU-TEST-001' })).length === 0);
assert('kc-nontarget-without-no', missingProductSections(filled({ kc: 'nontarget', kcNo: '' })).length === 0);
assert('kc-exempt-without-no', missingProductSections(filled({ kc: 'exempt', kcNo: '' })).length === 0);
assert('kc-unknown', missingProductSections(filled({ kc: '' })).some(([id]) => id === 'r6'));

assert(
  'energy-yes-empty-grade',
  missingProductSections(filled({ energy: 'yes', energyGrade: '' })).some(([id]) => id === 'r6'),
);
assert(
  'energy-yes-with-grade',
  missingProductSections(filled({ energy: 'yes', energyGrade: '1등급' })).length === 0,
);
assert('energy-no-without-grade', missingProductSections(filled({ energy: 'no', energyGrade: '' })).length === 0);
assert('energy-unknown', missingProductSections(filled({ energy: '' })).some(([id]) => id === 'r6'));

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
