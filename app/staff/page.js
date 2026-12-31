import Link from 'next/link';
import { requireStaffPage } from '../../lib/staff-page';
import StaffGate from './staff-gate';
import StaffShell from './staff-shell';
import styles from './page.module.css';

export const metadata = {
  title: '판매관리 | 영남컴퓨터',
  robots: { index: false, follow: false },
};

const LINKS = [
  {
    href: '/staff/products/new',
    title: '상품 등록',
    text: '상품명, 가격, 사진, 상세페이지를 입력하고 판매를 시작합니다.',
    action: '상품 등록 열기',
  },
  {
    href: '/staff/cases',
    title: '시공사례 관리',
    text: '시공사례를 검색하고 등록·공개 상태를 관리합니다.',
    action: '시공사례 관리 열기',
  },
  {
    href: '/shop',
    title: '쇼핑',
    text: '고객에게 보이는 쇼핑 목록을 확인합니다.',
    action: '쇼핑 보기',
  },
  {
    href: '/staff/products',
    title: '상품 목록',
    text: '저장된 상품의 분류, 가격, 재고와 판매 상태를 확인합니다.',
    action: '상품 목록 열기',
  },
  {
    href: '/staff/sales-settings',
    title: '판매 기준',
    text: '기본 배송비, 배송 방법, 반품·교환비, A/S 안내를 설정합니다.',
    action: '판매 기준 열기',
  },
];

export default async function StaffHomePage() {
  const gate = await requireStaffPage();
  if (gate.kind !== 'ok') return <StaffGate kind={gate.kind} />;
  return (
    <StaffShell current="home" title="판매관리">
      <div className={styles.grid}>
        {LINKS.map((item) => (
          <section className={styles.card} key={item.href}>
            <h2>
              {item.title}
              {item.preparing ? ' · 준비 중' : ''}
            </h2>
            <p>{item.text}</p>
            <Link className={item.preparing ? styles.btnLine : styles.btn} href={item.href}>
              {item.action}
            </Link>
          </section>
        ))}
      </div>
    </StaffShell>
  );
}
