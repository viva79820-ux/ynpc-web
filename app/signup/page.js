import { connection } from 'next/server';
import AuthShell from '../../components/auth-shell';
import { isAuthConfigured, isAuthMailReady } from '../../lib/auth-config';
import SignupForm from './signup-form';
import '../login/auth.css';
import '../terms/policy.css';

function PolicyLinks() {
  return (
    <p className="auth-switch policy-links">
      <a href="/terms">이용약관</a>
      {' · '}
      <a href="/privacy">개인정보 처리방침</a>
    </p>
  );
}

export const metadata = {
  title: '회원가입 | 영남컴퓨터',
};

export default async function SignupPage() {
  await connection();
  const ready = isAuthConfigured() && isAuthMailReady();
  return (
    <AuthShell
      title={ready ? '회원가입' : '회원가입 준비 중'}
      preparing="회원가입 연결 설정이 필요합니다."
      ready={ready}
      after={<PolicyLinks />}
    >
      <p className="lead">이메일로 가입한 뒤 메일 확인을 마치면 로그인할 수 있습니다.</p>
      <SignupForm />
    </AuthShell>
  );
}
