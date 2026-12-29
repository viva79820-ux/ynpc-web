import { SAMPLE_PRODUCTS, formatWon } from './products.js';

function assert(name, cond) {
  if (!cond) throw new Error(name);
}

const expected = [
  ['white-gaming', '/shop/sample-white-pc', '조립PC', 1250000, '1,250,000원', false],
  ['office-classroom', '/shop/office-classroom', '조립PC', 529000, '529,000원', false],
  ['input-set', '/shop/input-set', '주변기기', 29000, '29,000원', false],
  ['office-monitor', '/shop/office-monitor', '주변기기', 129000, '129,000원', false],
  ['used-mini', '/shop/used-mini', '중고PC', 219000, '219,000원', true],
  ['black-gaming', '/shop/black-gaming', '조립PC', 1180000, '1,180,000원', false],
  ['wireless-mouse', '/shop/wireless-mouse', '주변기기', 19000, '19,000원', false],
  ['wired-keyboard', '/shop/wired-keyboard', '주변기기', 22000, '22,000원', false],
];

assert('count', SAMPLE_PRODUCTS.length === 8);
expected.forEach(([key, href, categoryLabel, priceWon, price, soldOut], index) => {
  const item = SAMPLE_PRODUCTS[index];
  assert(key + '-key', item.key === key);
  assert(key + '-href', item.href === href);
  assert(key + '-category', item.categoryLabel === categoryLabel);
  assert(key + '-priceWon', item.priceWon === priceWon && Number.isInteger(item.priceWon));
  assert(key + '-price', item.price === price && item.price === formatWon(priceWon));
  assert(key + '-soldOut', item.soldOut === soldOut);
});

console.log('products.check.js ok');
