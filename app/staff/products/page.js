import StaffShell from '../staff-shell';
import styles from '../page.module.css';

export const metadata = {
  title: '상품 목록 | 영남컴퓨터 판매관리',
  robots: { index: false, follow: false },
};

export default function StaffProductsPage() {
  return (
    <StaffShell current="products" title="상품 목록">
      <div className={styles.preparing}>
        <p>상품 목록 화면은 준비 중입니다.</p>
      </div>
    </StaffShell>
  );
}
