import { connection } from 'next/server';
import AuthShell from '../../components/auth-shell';
import { isAuthConfigured } from '../../lib/auth-config';
import ResetPasswordForm from './reset-password-form';
import '../login/auth.css';

export const metadata = {
  title: '비밀번호 변경 | 영남컴퓨터',
};

export default async function ResetPasswordPage({ searchParams }) {
  await connection();
  const params = await searchParams;
  const token = typeof params.token === 'string' ? params.token : '';
  const invalid = params.error === 'INVALID_TOKEN' || !token;
  const ready = isAuthConfigured();
  return (
    <AuthShell
      title={ready ? '비밀번호 변경' : '비밀번호 변경 준비 중'}
      preparing="비밀번호 재설정 연결 설정이 필요합니다."
    >
      <p className="lead">메일로 받은 링크에서 새 비밀번호를 입력합니다.</p>
      <ResetPasswordForm token={invalid ? '' : token} invalid={invalid} />
    </AuthShell>
  );
}
