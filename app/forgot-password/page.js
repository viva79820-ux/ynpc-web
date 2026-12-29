import { connection } from 'next/server';
import AuthShell from '../../components/auth-shell';
import { isAuthConfigured, isAuthMailReady } from '../../lib/auth-config';
import ForgotPasswordForm from './forgot-password-form';
import '../login/auth.css';

export const metadata = {
  title: '비밀번호 재설정 | 영남컴퓨터',
};

export default async function ForgotPasswordPage() {
  await connection();
  const ready = isAuthConfigured() && isAuthMailReady();
  return (
    <AuthShell
      title={ready ? '비밀번호 재설정' : '비밀번호 재설정 준비 중'}
      preparing="비밀번호 재설정 연결 설정이 필요합니다."
      ready={ready}
    >
      <p className="lead">가입한 이메일을 입력하면 재설정 안내를 요청할 수 있습니다.</p>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
