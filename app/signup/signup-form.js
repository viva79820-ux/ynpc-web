'use client';

import { useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { authErrorMessage } from '../login/auth-errors';

export default function SignupForm({ termsVersion, privacyVersion }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.confirmAge14.checked) {
      setError(true);
      setMessage('만 14세 이상임을 확인해 주세요.');
      return;
    }
    if (!form.agreeTerms.checked || !form.agreePrivacy.checked) {
      setError(true);
      setMessage('이용약관과 개인정보 처리방침에 각각 동의해 주세요.');
      return;
    }
    setPending(true);
    setError(false);
    setMessage('가입 중입니다.');
    const { error: resultError } = await authClient.signUp.email({
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      password: form.password.value,
      callbackURL: '/login?verified=1',
      confirmAge14: true,
      agreeTerms: true,
      agreePrivacy: true,
      termsDocVersion: termsVersion,
      privacyDocVersion: privacyVersion,
    });
    form.password.value = '';
    if (resultError) {
      setError(true);
      setMessage(resultError.status === 503
        ? (resultError.message || '인증 메일을 보낼 수 없습니다. 잠시 후 다시 시도해 주세요.')
        : resultError.status === 400 && resultError.message
          ? resultError.message
          : authErrorMessage(resultError, '가입하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      setPending(false);
      return;
    }
    setDone(true);
    setMessage('요청을 처리했습니다. 안내 메일이 도착하면 메일함에서 확인한 뒤 로그인해 주세요.');
    setPending(false);
  }

  if (done) {
    return (
      <div className="auth-card">
        <p className="auth-status" role="status">{message}</p>
        <p className="auth-switch"><a href="/login">로그인</a></p>
      </div>
    );
  }

  return (
    <form className="auth-card" onSubmit={onSubmit}>
      <label className="auth-field">
        <span>이름</span>
        <input type="text" name="name" autoComplete="name" required maxLength={80} />
      </label>
      <label className="auth-field">
        <span>이메일</span>
        <input type="email" name="email" autoComplete="email" required />
      </label>
      <label className="auth-field">
        <span>비밀번호</span>
        <input type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} />
      </label>
      <div className="auth-age">
        <label>
          <input type="checkbox" name="confirmAge14" required />
          <span>만 14세 이상입니다</span>
        </label>
      </div>
      <div className="auth-consent">
        <label>
          <input type="checkbox" name="agreeTerms" required />
          <span><a href="/terms">이용약관</a>에 동의합니다.</span>
        </label>
        <label>
          <input type="checkbox" name="agreePrivacy" required />
          <span><a href="/privacy">개인정보 처리방침</a>에 동의합니다.</span>
        </label>
      </div>
      <button className="btn" type="submit" disabled={pending}>회원가입</button>
      <p className={'auth-status' + (error ? ' is-error' : '')} role="status">{message}</p>
      <p className="auth-switch">이미 계정이 있으면 <a href="/login">로그인</a></p>
    </form>
  );
}
