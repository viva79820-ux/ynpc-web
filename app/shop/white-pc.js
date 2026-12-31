export const WHITE_PC_ID = 'white-gaming-pc';

// 스마트스토어 화이트 PC에 표시된 배송 조건을 적용한다.
const shippingFee = '직접배송 가능 지역 무료';
const shippingMethod = '직접배송';

export function formatWon(value) {
  return value.toLocaleString('ko-KR') + '원';
}

export const WHITE_PC = {
  id: WHITE_PC_ID,
  href: '/shop/' + WHITE_PC_ID,
  category: '조립PC',
  shortName: '영남컴퓨터 화이트 게이밍 조립PC',
  name: '영남컴퓨터 화이트 게이밍 조립PC 라이젠 5 5600 RTX 5060 8GB DDR4 16GB SSD 500GB',
  spec: '라이젠 5 5600, RTX 5060 8GB',
  price: 1250000,
  stock: '재고 문의',
  photoAlt: '화이트 게이밍 조립PC 정면',
  photoNote: '대표 사진은 AI로 만든 예상도입니다. 실제 케이스와 조명, 부품 배치는 다를 수 있습니다.',
  listPhotoNote: 'AI 예상 이미지',
  seller: '영남컴퓨터',
  asPhone: '010-4788-2336',
  shippingFee,
  shippingMethod,
  options: [
    { id: 'body', label: '본체만', extra: 0 },
    { id: 'win11', label: '윈도우 11 설치 포함 (정품 라이선스 별도)', extra: 50000 },
  ],
  detailTitle: '화이트 게이밍 PC',
  detailLead: 'Ryzen 5 5600 / GeForce RTX 5060 8GB',
  detailBand: '본체 1대 구성입니다. 모니터와 주변기기는 포함되지 않습니다.',
  detailAiNote: '대표 사진은 AI로 만든 예상도입니다. 실제 케이스와 조명, 부품 배치는 다를 수 있습니다.',
  installTitle: '대구 중구 방문 설치',
  installLead: '조립·검수 약 3~5영업일, 설치 약 30분~1시간은 예시입니다.',
  installNote: '방문 설치 일정과 비용은 상담으로 안내합니다.',
  licenseNote: 'Windows 11 정품 라이선스는 별도입니다.',
  depositTitle: '무통장입금 안내',
  depositAccount: '농협은행 312-0188-3996-41 · 예금주 김영우',
  depositNote: '구매 상담으로 재고와 최종 입금액을 확인한 뒤 입금해 주세요.',
  specs: [
    ['CPU', 'AMD 라이젠 5 5600'],
    ['그래픽카드', 'GeForce RTX 5060 8GB 화이트'],
    ['메모리', 'DDR4 16GB (8GB × 2)'],
    ['저장장치', 'NVMe SSD 500GB'],
    ['파워', '정격 600W'],
    ['케이스', '화이트 어항형'],
    ['CPU 쿨러', '화이트'],
  ],
  notice: [
    ['품명 및 모델명', '영남컴퓨터 화이트 게이밍 조립PC 라이젠 5 5600 RTX 5060 8GB DDR4 16GB SSD 500GB'],
    ['KC 인증 정보', '상담으로 안내'],
    ['제조자', '상담으로 안내'],
    ['제조국', '상담으로 안내'],
    ['품질보증기준', '상담으로 안내'],
    ['A/S 책임자와 전화번호', '010-4788-2336'],
  ],
  policy: [
    ['배송비', shippingFee],
    ['배송 방법', shippingMethod],
    ['배송 가능 지역', '상담으로 안내'],
    ['단순 변심 반품·교환', '상담으로 안내'],
    ['하자·오배송', '상담으로 안내'],
    ['신청 방법', '010-4788-2336'],
    ['A/S 안내', 'A/S 필요 시 전화 문의 주시기 바랍니다.'],
  ],
};

export function getPublicProduct(id) {
  return id === WHITE_PC_ID ? WHITE_PC : null;
}

export function productTotal(price, extra, qty, optionId) {
  if (!optionId) return 0;
  return (price + extra) * qty;
}
