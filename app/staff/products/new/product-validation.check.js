import {
  enteredDigits,
  missingProductSections,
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
assert('option-sum', sumOptionStock([{ stock: '3' }, { stock: '5' }]) === 8);
assert('option-sum-zero', sumOptionStock([{ stock: '0' }, { stock: '0' }]) === 0);

const empty = missingProductSections({}).map(([, label]) => label);
assert(
  'empty-required',
  empty.join(',') ===
    '기본 정보,판매가와 재고,상품 사진,상세페이지,상품 주요정보,상품정보제공고시,배송·반품·교환,A/S와 특이사항',
);

assert('price-empty-missing', missingProductSections(filled({ price: '' })).some(([id]) => id === 'r2'));
assert('price-zero-ok', missingProductSections(filled({ price: '0' })).length === 0);
assert('stock-empty-missing', missingProductSections(filled({ stock: '' })).some(([id]) => id === 'r2'));
assert('stock-zero-ok', missingProductSections(filled({ stock: '0' })).length === 0);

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

console.log('product-validation.check.js passed');
