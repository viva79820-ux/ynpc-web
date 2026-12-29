import AuthShell from '../../components/auth-shell';
import { allowAccountDelete } from '../../lib/auth-config';
import { requireSessionPage } from '../../lib/session-page';
import MypageActions from './mypage-actions';
import '../login/auth.css';

export const metadata = {
  title: '마이페이지 | 영남컴퓨터',
  robots: { index: false, follow: false },
};

export default async function MypagePage() {
  const page = await requireSessionPage();
  if (page.kind === 'preparing') {
    return (
      <AuthShell
        title="마이페이지 준비 중"
        preparing="마이페이지 연결 설정이 필요합니다."
        ready={false}
      />
    );
  }

  return (
    <AuthShell title="마이페이지" preparing="마이페이지 연결 설정이 필요합니다.">
      <p className="lead">로그인한 계정의 정보입니다.</p>
      <div className="auth-card">
        <dl className="auth-profile">
          <div>
            <dt>이름</dt>
            <dd>{page.name}</dd>
          </div>
          <div>
            <dt>이메일</dt>
            <dd>{page.email}</dd>
          </div>
          <div>
            <dt>인증 상태</dt>
            <dd>{page.emailVerified ? '이메일 확인됨' : '이메일 확인 전'}</dd>
          </div>
        </dl>
        <MypageActions allowDelete={allowAccountDelete()} />
      </div>
    </AuthShell>
  );
}
