import { connection } from 'next/server';
import AuthShell from '../../components/auth-shell';
import { isAuthConfigured } from '../../lib/auth-config';
import { confirmedAccount } from '../../lib/session-page';
import LoginForm from './login-form';
import './auth.css';

export const metadata = {
  title: '로그인 | 영남컴퓨터',
};

export default async function LoginPage({ searchParams }) {
  await connection();
  const params = await searchParams;
  const ready = isAuthConfigured();
  return (
    <AuthShell
      title={ready ? '로그인' : '로그인 준비 중'}
      preparing="로그인 연결 설정이 필요합니다."
    >
      <p className="lead">이메일과 비밀번호로 로그인합니다.</p>
      <LoginForm verified={params.verified === '1' && !params.error} account={await confirmedAccount()} />
    </AuthShell>
  );
}
