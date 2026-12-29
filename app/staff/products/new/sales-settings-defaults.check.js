import { emptyProductSalesFields, productFieldsFromSalesSettings } from './sales-settings-defaults.js';

const results = [];

function record(name, ok) {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
}

const empty = emptyProductSalesFields();
record(
  'empty product sales fields stay blank',
  empty.shipFee === '' &&
    empty.shipAmount === '' &&
    empty.islandFee === '' &&
    empty.returnFee === '' &&
    empty.exchangeFee === '' &&
    empty.asGuide === '',
);

const missing = productFieldsFromSalesSettings();
record(
  'missing settings do not invent defaults',
  missing.shipFee === '' &&
    missing.shipAmount === '' &&
    missing.shipMethod === '' &&
    missing.returnFee === '' &&
    missing.exchangeFee === '' &&
    missing.asGuide === '',
);

const blank = productFieldsFromSalesSettings({
  baseShipFee: '',
  shipMethod: '',
  shipPeriod: '',
  islandFee: '',
  returnFee: '',
  exchangeFee: '',
  asGuide: '',
});
record('blank settings stay blank', blank.shipFee === '' && blank.returnFee === '' && blank.exchangeFee === '');

const zero = productFieldsFromSalesSettings({
  baseShipFee: '0',
  islandFee: '0',
  returnFee: '0',
  exchangeFee: '0',
});
record('zero shipping fee becomes free', zero.shipFee === 'free' && zero.shipAmount === '');
record('zero extra and return fees stay zero', zero.islandFee === '0' && zero.returnFee === '0' && zero.exchangeFee === '0');

const paid = productFieldsFromSalesSettings({
  baseShipFee: '3,500',
  shipMethod: '택배',
  shipPeriod: '2-3일',
  islandFee: '1,200',
  returnFee: '1,500',
  exchangeFee: '2,500',
  asGuide: '평일 문의',
});
record(
  'saved settings fill new product fields',
  paid.shipFee === 'paid' &&
    paid.shipAmount === '3,500' &&
    paid.shipMethod === '택배' &&
    paid.shipPeriod === '2-3일' &&
    paid.islandFee === '1,200' &&
    paid.returnFee === '1,500' &&
    paid.exchangeFee === '2,500' &&
    paid.asGuide === '평일 문의',
);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
