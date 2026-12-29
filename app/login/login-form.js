'use client';

import { useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { authErrorMessage } from './auth-errors';

export default function LoginForm({ verified }) {
  const [message, setMessage] = useState(verified ? '이메일 확인이 끝났습니다. 로그인해 주세요.' : '');
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');

  async function onSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = form.email.value.trim();
    setPending(true);
    setError(false);
    setUnverifiedEmail('');
    setMessage('로그인 중입니다.');
    const { error: resultError } = await authClient.signIn.email({
      email,
      password: form.password.value,
    });
    form.password.value = '';
    if (resultError) {
      setError(true);
      setMessage(authErrorMessage(resultError, '로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      if (resultError.status === 403 || resultError.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(email);
      }
      setPending(false);
      return;
    }
    setSignedIn(true);
    setMessage('로그인했습니다.');
    setPending(false);
  }

  async function onResend() {
    if (!unverifiedEmail) return;
    setPending(true);
    setError(false);
    setMessage('인증 메일을 보내는 중입니다.');
    const { error: resultError } = await authClient.sendVerificationEmail({
      email: unverifiedEmail,
      callbackURL: '/login?verified=1',
    });
    if (resultError) {
      setError(true);
      setMessage(resultError.status === 503
        ? '인증 메일을 보낼 수 없습니다. 잠시 후 다시 시도해 주세요.'
        : '인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.');
      setPending(false);
      return;
    }
    setError(false);
    setMessage('요청을 처리했습니다. 안내 메일이 도착하면 메일함에서 확인해 주세요.');
    setPending(false);
  }

  async function onSignOut() {
    setPending(true);
    await authClient.signOut();
    setSignedIn(false);
    setError(false);
    setMessage('로그아웃했습니다.');
    setPending(false);
  }

  if (signedIn) {
    return (
      <div className="auth-card">
        <p className="auth-status" role="status">{message}</p>
        <p className="auth-switch"><a href="/mypage">마이페이지</a></p>
        <button className="btn" type="button" onClick={onSignOut} disabled={pending}>로그아웃</button>
      </div>
    );
  }

  return (
    <form className="auth-card" onSubmit={onSubmit}>
      <label className="auth-field">
        <span>이메일</span>
        <input type="email" name="email" autoComplete="username" required />
      </label>
      <label className="auth-field">
        <span>비밀번호</span>
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      <button className="btn" type="submit" disabled={pending}>로그인</button>
      {unverifiedEmail ? (
        <button className="btn" type="button" disabled={pending} onClick={onResend}>인증 메일 다시 받기</button>
      ) : null}
      <p className={'auth-status' + (error ? ' is-error' : '')} role="status">{message}</p>
      <p className="auth-switch">계정이 없으면 <a href="/signup">회원가입</a></p>
      <p className="auth-switch"><a href="/forgot-password">비밀번호 재설정</a></p>
    </form>
  );
}
