'use client';

import { useState } from 'react';
import { authClient } from '../../lib/auth-client';

export default function ForgotPasswordForm() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError(false);
    setMessage('요청 중입니다.');
    const { error: resultError } = await authClient.requestPasswordReset({
      email: form.email.value.trim(),
      redirectTo: '/reset-password',
    });
    if (resultError) {
      setError(true);
      setMessage(resultError.status === 503
        ? '메일을 보낼 수 없습니다. 잠시 후 다시 시도해 주세요.'
        : resultError.status === 429
          ? '요청이 많습니다. 잠시 후 다시 시도해 주세요.'
          : '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      setPending(false);
      return;
    }
    setDone(true);
    setMessage('요청을 처리했습니다. 등록된 이메일이면 안내 메일이 도착할 수 있습니다.');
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
        <span>이메일</span>
        <input type="email" name="email" autoComplete="email" required />
      </label>
      <button className="btn" type="submit" disabled={pending}>재설정 요청</button>
      <p className={'auth-status' + (error ? ' is-error' : '')} role="status">{message}</p>
      <p className="auth-switch"><a href="/login">로그인</a></p>
    </form>
  );
}
