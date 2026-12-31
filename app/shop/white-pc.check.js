import { readFileSync } from 'node:fs';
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
assert(WHITE_PC.shippingFee === '직접배송 가능 지역 무료', '직접배송 가능 지역에는 무료로 배송한다');
assert(WHITE_PC.shippingMethod === '직접배송', '화이트 PC는 직접배송으로 안내한다');
assert(WHITE_PC.policy.some(([label, value]) => label === '배송비' && value === WHITE_PC.shippingFee), '상세 상단과 배송 안내의 배송비가 같아야 한다');
assert(WHITE_PC.policy.some(([label, value]) => label === '배송 방법' && value === WHITE_PC.shippingMethod), '상세 상단과 배송 안내의 배송 방법이 같아야 한다');
assert(WHITE_PC.policy.some(([label, value]) => label === '배송 가능 지역' && value === '상담으로 안내'), '배송 가능 지역은 상담으로 확인한다');
assert(WHITE_PC.policy.some((row) => row[0] === '단순 변심 반품·교환' && row[1] === '상담으로 안내'), '반품 조건은 상담으로 안내한다');
assert(WHITE_PC.licenseNote === 'Windows 11 정품 라이선스는 별도입니다.', '라이선스 별도 안내가 있어야 한다');
assert(WHITE_PC.depositTitle === '무통장입금 안내', '입금 안내 제목이 있어야 한다');
assert(WHITE_PC.depositAccount === '농협은행 312-0188-3996-41 · 예금주 김영우', '입금 계좌는 확인된 은행·계좌·예금주다');
assert(
  WHITE_PC.depositNote === '구매 상담으로 재고와 최종 입금액을 확인한 뒤 입금해 주세요.',
  '입금 전에 상담으로 재고와 최종 금액을 확인하도록 안내한다',
);
assert(WHITE_PC.options.length === 2, '옵션은 본체만과 윈도우 설치 포함 두 가지다');
assert(WHITE_PC.options[0].id === 'body' && WHITE_PC.options[0].label === '본체만' && WHITE_PC.options[0].extra === 0, '본체만 추가금은 0원이다');
assert(
  WHITE_PC.options[1].id === 'win11' &&
    WHITE_PC.options[1].label === '윈도우 11 설치 포함 (정품 라이선스 별도)' &&
    WHITE_PC.options[1].extra === 50000,
  '윈도우 설치 포함 추가금은 50000원이다',
);
assert(WHITE_PC.installNote === '방문 설치 일정과 비용은 상담으로 안내합니다.', '방문 설치 일정과 비용은 상담으로 안내한다');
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
const footer = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
assert(footer.includes(WHITE_PC.depositAccount), '공통 푸터 계좌는 상세 입금 계좌와 같다');
assert(footer.includes('대표자 김영우') && footer.includes('634-36-01723'), '푸터 사업자 정보는 유지한다');
assert(!footer.includes('통장사본') && !JSON.stringify(WHITE_PC).includes('NACFKRSE'), '통장 사본 원본과 SWIFT는 넣지 않는다');

console.log('white-pc.check.js passed');
