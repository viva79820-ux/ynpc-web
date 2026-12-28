import StaffShell from '../staff-shell';
import styles from '../page.module.css';

export const metadata = {
  title: '판매 기준 | 영남컴퓨터 판매관리',
  robots: { index: false, follow: false },
};

export default function StaffSalesSettingsPage() {
  return (
    <StaffShell current="sales" title="판매 기준">
      <div className={styles.preparing}>
        <p>판매 기준 화면은 준비 중입니다.</p>
      </div>
    </StaffShell>
  );
}
