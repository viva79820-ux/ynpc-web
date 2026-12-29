import { connection } from 'next/server';
import AuthShell from '../../components/auth-shell';
import { isAuthConfigured, isAuthMailReady } from '../../lib/auth-config';
import { readSignupPolicies } from '../../lib/signup-consent';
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
  const authReady = isAuthConfigured() && isAuthMailReady();
  const policies = authReady ? await readSignupPolicies() : null;
  const ready = Boolean(authReady && policies);
  const preparing = authReady
    ? '이용약관과 개인정보 처리방침이 준비되지 않았습니다.'
    : '회원가입 연결 설정이 필요합니다.';
  return (
    <AuthShell
      title={ready ? '회원가입' : '회원가입 준비 중'}
      preparing={preparing}
      ready={ready}
      after={<PolicyLinks />}
    >
      <p className="lead">이메일로 가입한 뒤 메일 확인을 마치면 로그인할 수 있습니다.</p>
      {policies ? (
        <SignupForm
          termsVersion={policies.terms.version}
          privacyVersion={policies.privacy.version}
        />
      ) : null}
    </AuthShell>
  );
}
