// 예시 화면 전용 자료. 운영 상품·DB와 연결하지 않는다.
// 상세 주소·짧은 이름·분류·가격·품절은 목록 예시 자료를 따른다.
import { SAMPLE_PRODUCTS } from '../_grid/products';

function catalogId(item) {
  return item.href.replace(/^\/shop\//, '');
}

function catalogPrice(item) {
  return Number(item.price.replace(/[^\d]/g, ''));
}

function catalogFields(item) {
  return {
    id: catalogId(item),
    category: item.categoryLabel,
    shortName: item.name,
    price: catalogPrice(item),
    soldOut: item.soldOut,
  };
}

const WHITE_ITEM = SAMPLE_PRODUCTS.find((item) => item.key === 'white-gaming');

export const SAMPLE_ID = catalogId(WHITE_ITEM);

const SHOP_NOTICE = [
  ['품명 및 모델명', '확인 후 입력'],
  ['KC 인증 정보', '확인 후 입력'],
  ['제조자', '확인 후 입력'],
  ['제조국', '확인 후 입력'],
  ['품질보증기준', '확인 후 입력'],
  ['A/S 책임자와 전화번호', '010-4788-2336'],
];

const SHOP_POLICY = [
  ['배송비', '무료배송 (직접배송)'],
  ['단순 변심 반품·교환', '받은 날부터 7일 이내. 반품 3,000원, 교환 6,000원'],
  ['하자·오배송', '받은 날부터 3개월, 안 날부터 30일 이내. 비용은 판매자 부담'],
  ['신청 방법', '마이페이지 주문 내역 또는 010-4788-2336'],
  ['A/S 안내', 'A/S 필요 시 전화 문의 주시기 바랍니다.'],
];

export const SAMPLE_PRODUCT = {
  ...catalogFields(WHITE_ITEM),
  name: '영남컴퓨터 화이트 게이밍 조립PC 라이젠 5 5600 RTX 5060 8GB DDR4 16GB SSD 500GB',
  hasPhoto: true,
  shippingFee: '무료배송',
  shippingMethod: '직접배송',
  seller: '영남컴퓨터',
  asPhone: '010-4788-2336',
  photoAlt: '화이트 게이밍 조립PC 정면',
  photoNote: '대표 사진은 AI로 만든 예상도입니다. 실제 케이스와 조명, 부품 배치는 다를 수 있습니다.',
  options: [{ id: 'win11', label: '윈도우 11 설치', extra: 0 }],
  detailTitle: '화이트 게이밍 PC',
  detailLead: 'Ryzen 5 5600 / GeForce RTX 5060 8GB',
  detailBand: '본체 1대 구성입니다. 모니터와 주변기기는 포함되지 않습니다.',
  detailAiNote: '대표 사진은 AI로 만든 예상도입니다. 실제 케이스와 조명, 부품 배치는 다를 수 있습니다.',
  installTitle: '대구 중구 방문 설치비 포함',
  installLead: '조립·검수 약 3~5영업일, 설치 약 30분~1시간은 예시입니다.',
  installNote: '실제 일정은 상담 때 확정합니다.',
  licenseNote: 'Windows 11 정품 라이선스는 별도입니다.',
  specs: [
    ['CPU', 'AMD 라이젠 5 5600'],
    ['그래픽카드', 'GeForce RTX 5060 8GB 화이트'],
    ['메모리', 'DDR4 16GB (8GB × 2)'],
    ['저장장치', 'NVMe SSD 500GB'],
    ['파워', '정격 600W'],
    ['케이스', '화이트 어항형'],
    ['CPU 쿨러', '화이트'],
  ],
  notice: SHOP_NOTICE,
  policy: SHOP_POLICY,
};

function listOnlyProduct(item) {
  const fields = catalogFields(item);
  return {
    ...fields,
    name: fields.shortName,
    hasPhoto: false,
    shippingFee: '확인 후 입력',
    shippingMethod: '확인 후 입력',
    seller: '영남컴퓨터',
    asPhone: '010-4788-2336',
    photoAlt: '',
    photoNote: '상품 사진이 없습니다.',
    options: [],
    detailTitle: fields.shortName,
    detailLead: '',
    detailBand: '',
    detailAiNote: '',
    installTitle: '',
    installLead: '',
    installNote: '',
    licenseNote: '',
    specs: [],
    notice: SHOP_NOTICE,
    policy: [
      ['배송비', '확인 후 입력'],
      ['단순 변심 반품·교환', '확인 후 입력'],
      ['하자·오배송', '확인 후 입력'],
      ['신청 방법', '010-4788-2336'],
      ['A/S 안내', 'A/S 필요 시 전화 문의 주시기 바랍니다.'],
    ],
  };
}

const PRODUCTS = Object.fromEntries(
  SAMPLE_PRODUCTS.map((item) => [
    catalogId(item),
    item.key === 'white-gaming' ? SAMPLE_PRODUCT : listOnlyProduct(item),
  ]),
);

export function getSampleProduct(id) {
  return PRODUCTS[id] || null;
}

export function relatedSampleProducts(id) {
  const current = PRODUCTS[id];
  if (!current) return [];
  const others = Object.values(PRODUCTS).filter((item) => item.id !== id);
  return [
    ...others.filter((item) => item.category === current.category),
    ...others.filter((item) => item.category !== current.category),
  ];
}

export function formatWon(value) {
  return value.toLocaleString('ko-KR') + '원';
}

export function sampleTotal(price, extra, qty, optionId) {
  if (!optionId) return 0;
  return (price + extra) * qty;
}
