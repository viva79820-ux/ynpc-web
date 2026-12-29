import styles from './page.module.css';

export default function StaffGate({ kind }) {
  const preparing = kind === 'preparing';
  return (
    <div className={styles.page}>
      <main className={styles.gate}>
        <h1>{preparing ? '판매관리 준비 중' : '접근할 수 없습니다'}</h1>
        <div className={styles.preparing}>
          <p>
            {preparing
              ? '판매관리 연결 설정이 필요합니다.'
              : '직원만 볼 수 있습니다.'}
          </p>
        </div>
        <p className={styles.gateLinks}>
          <a href="/">홈으로</a>
          {preparing ? null : (
            <>
              {' · '}
              <a href="/login">로그인</a>
            </>
          )}
        </p>
      </main>
    </div>
  );
}
