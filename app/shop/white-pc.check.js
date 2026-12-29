import { WHITE_PC, WHITE_PC_ID, formatWon, getPublicProduct, productTotal } from './white-pc.js';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(getPublicProduct(WHITE_PC_ID) === WHITE_PC, '공개 상품 주소가 화이트 PC를 반환해야 한다');
assert(getPublicProduct('sample-white-pc') === null, '검수 예시 주소는 공개하지 않는다');
assert(getPublicProduct('office-classroom') === null, '다른 상품 주소는 공개하지 않는다');
assert(getPublicProduct('constructor') === null, '예약어 주소는 공개하지 않는다');
assert(getPublicProduct('__proto__') === null, '프로토타입 주소는 공개하지 않는다');
assert(WHITE_PC.price === 1250000, '확인된 기본가는 1250000원이다');
assert(formatWon(WHITE_PC.price) === '1,250,000원', '기본가 표시는 1,250,000원이다');
assert(WHITE_PC.stock === '재고 문의', '재고는 문의로 안내한다');
assert(WHITE_PC.shippingFee === '상담으로 안내', '배송비는 상담으로 안내한다');
assert(WHITE_PC.policy.some((row) => row[0] === '단순 변심 반품·교환' && row[1] === '상담으로 안내'), '반품 조건은 상담으로 안내한다');
assert(WHITE_PC.licenseNote === 'Windows 11 정품 라이선스는 별도입니다.', '라이선스 별도 안내가 있어야 한다');
assert(WHITE_PC.options.length === 2, '옵션은 본체만과 윈도우 설치 포함 두 가지다');
assert(WHITE_PC.options[0].id === 'body' && WHITE_PC.options[0].label === '본체만' && WHITE_PC.options[0].extra === 0, '본체만 추가금은 0원이다');
assert(
  WHITE_PC.options[1].id === 'win11' &&
    WHITE_PC.options[1].label === '윈도우 11 설치 포함 (정품 라이선스 별도)' &&
    WHITE_PC.options[1].extra === 50000,
  '윈도우 설치 포함 추가금은 50000원이다',
);
assert(WHITE_PC.installNote === '방문 설치 일정과 비용은 상담으로 안내합니다.', '방문 설치 일정과 비용은 상담으로 안내한다');
assert(!JSON.stringify(WHITE_PC).includes('무료배송'), '확인되지 않은 무료배송은 넣지 않는다');
assert(!JSON.stringify(WHITE_PC).includes('확인 후 입력'), '내부 확인 문구는 공개 화면에 두지 않는다');
assert(WHITE_PC.notice.some((row) => row[0] === '품명 및 모델명' && row[1] === WHITE_PC.name), '고시 품명은 확인된 상품명을 쓴다');
assert(WHITE_PC.notice.some((row) => row[0] === 'KC 인증 정보' && row[1] === '상담으로 안내'), 'KC 인증은 상담으로 안내한다');
assert(WHITE_PC.notice.some((row) => row[0] === '제조자' && row[1] === '상담으로 안내'), '제조자는 상담으로 안내한다');
assert(WHITE_PC.notice.some((row) => row[0] === '제조국' && row[1] === '상담으로 안내'), '제조국은 상담으로 안내한다');
assert(WHITE_PC.notice.some((row) => row[0] === '품질보증기준' && row[1] === '상담으로 안내'), '품질보증기준은 상담으로 안내한다');
assert(productTotal(WHITE_PC.price, 0, 1, '') === 0, '옵션 전에는 합계를 계산하지 않는다');
assert(productTotal(WHITE_PC.price, WHITE_PC.options[0].extra, 1, 'body') === 1250000, '본체만 1대 합계는 1,250,000원이다');
assert(productTotal(WHITE_PC.price, WHITE_PC.options[0].extra, 2, 'body') === 2500000, '본체만 2대 합계는 2,500,000원이다');
assert(productTotal(WHITE_PC.price, WHITE_PC.options[1].extra, 1, 'win11') === 1300000, '윈도우 설치 포함 1대 합계는 1,300,000원이다');
assert(productTotal(WHITE_PC.price, WHITE_PC.options[1].extra, 2, 'win11') === 2600000, '윈도우 설치 포함 2대 합계는 2,600,000원이다');

console.log('white-pc.check.js passed');
