export const CATEGORIES = [
  { id: 'all', label: '전체' },
  { id: 'assembled', label: '조립PC' },
  { id: 'used', label: '중고PC' },
  { id: 'accessories', label: '주변기기' },
];

export function formatWon(value) {
  return value.toLocaleString('ko-KR') + '원';
}

const SAMPLE_PRODUCT_ROWS = [
  {
    key: 'white-gaming',
    href: '/shop/sample-white-pc',
    category: 'assembled',
    categoryLabel: '조립PC',
    name: '영남컴퓨터 화이트 게이밍 조립PC',
    spec: '라이젠 5 5600, RTX 5060 8GB',
    price: 1250000,
    stock: '재고 문의',
    soldOut: false,
    photo: '화이트 게이밍 조립PC 제품 사진',
    recommended: true,
    isNew: false,
  },
  {
    key: 'office-classroom',
    href: '/shop/office-classroom',
    category: 'assembled',
    categoryLabel: '조립PC',
    name: '사무·학원용 조립PC',
    spec: '라이젠 5 5600G, 메모리 16GB, SSD 500GB',
    price: 529000,
    stock: '재고 있음',
    soldOut: false,
    photo: '사무·학원용 PC 본체 사진',
    recommended: true,
    isNew: false,
  },
  {
    key: 'input-set',
    href: '/shop/input-set',
    category: 'accessories',
    categoryLabel: '주변기기',
    name: '유선 키보드·마우스 세트',
    spec: 'USB 연결, 키보드·마우스 포함',
    price: 29000,
    stock: '재고 있음',
    soldOut: false,
    photo: '키보드·마우스 세트 제품 사진',
    recommended: true,
    isNew: false,
  },
  {
    key: 'office-monitor',
    href: '/shop/office-monitor',
    category: 'accessories',
    categoryLabel: '주변기기',
    name: '24형 사무용 모니터',
    spec: '24형, FHD, HDMI',
    price: 129000,
    stock: '재고 있음',
    soldOut: false,
    photo: '24형 사무용 모니터 제품 사진',
    recommended: true,
    isNew: false,
  },
  {
    key: 'used-mini',
    href: '/shop/used-mini',
    category: 'used',
    categoryLabel: '중고PC',
    name: '중고 사무용 미니 PC',
    spec: '인텔 코어 i5, 메모리 8GB, SSD 256GB',
    price: 219000,
    stock: '품절',
    soldOut: true,
    photo: '중고 미니 PC 실사진',
    recommended: false,
    isNew: true,
  },
  {
    key: 'black-gaming',
    href: '/shop/black-gaming',
    category: 'assembled',
    categoryLabel: '조립PC',
    name: '블랙 게이밍 조립PC',
    spec: '라이젠 5 7500F, RTX 5060 8GB',
    price: 1180000,
    stock: '재고 있음',
    soldOut: false,
    photo: '블랙 게이밍 PC 제품 사진',
    recommended: false,
    isNew: true,
  },
  {
    key: 'wireless-mouse',
    href: '/shop/wireless-mouse',
    category: 'accessories',
    categoryLabel: '주변기기',
    name: '무선 사무용 마우스',
    spec: 'USB 수신기 연결, 저소음 버튼',
    price: 19000,
    stock: '재고 있음',
    soldOut: false,
    photo: '무선 사무용 마우스 제품 사진',
    recommended: false,
    isNew: true,
  },
  {
    key: 'wired-keyboard',
    href: '/shop/wired-keyboard',
    category: 'accessories',
    categoryLabel: '주변기기',
    name: '유선 사무용 키보드',
    spec: 'USB 연결, 숫자 키 포함',
    price: 22000,
    stock: '재고 있음',
    soldOut: false,
    photo: '유선 사무용 키보드 제품 사진',
    recommended: false,
    isNew: true,
  },
];

// price stays the list/staff display string; priceWon is the integer won amount.
export const SAMPLE_PRODUCTS = SAMPLE_PRODUCT_ROWS.map((item) => ({
  ...item,
  priceWon: item.price,
  price: formatWon(item.price),
}));

export function normalizeSearch(value) {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

export function productMatches(product, category, query) {
  const inCategory = category === 'all' || product.category === category;
  const term = normalizeSearch(query);
  const haystack = normalizeSearch(product.name + ' ' + product.categoryLabel + ' ' + product.spec);
  return inCategory && haystack.includes(term);
}
