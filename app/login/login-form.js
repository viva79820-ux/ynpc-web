'use client';

import { useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { authErrorMessage } from './auth-errors';

export default function LoginForm({ verified }) {
  const [message, setMessage] = useState(verified ? '이메일 확인이 끝났습니다. 로그인해 주세요.' : '');
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError(false);
    setMessage('로그인 중입니다.');
    const { error: resultError } = await authClient.signIn.email({
      email: form.email.value.trim(),
      password: form.password.value,
    });
    form.password.value = '';
    if (resultError) {
      setError(true);
      setMessage(authErrorMessage(resultError, '로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      setPending(false);
      return;
    }
    setSignedIn(true);
    setMessage('로그인했습니다.');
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
      <p className={'auth-status' + (error ? ' is-error' : '')} role="status">{message}</p>
      <p className="auth-switch">계정이 없으면 <a href="/signup">회원가입</a></p>
    </form>
  );
}
