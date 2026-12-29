'use client';

import { useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { authErrorMessage } from '../login/auth-errors';

export default function ResetPasswordForm({ token, invalid }) {
  const [message, setMessage] = useState(invalid ? '비밀번호 재설정 링크가 올바르지 않거나 만료되었습니다.' : '');
  const [error, setError] = useState(Boolean(invalid));
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError(false);
    setMessage('비밀번호를 변경하는 중입니다.');
    const { error: resultError } = await authClient.resetPassword({
      newPassword: form.password.value,
      token,
    });
    form.password.value = '';
    if (resultError) {
      setError(true);
      setMessage(resultError.code === 'INVALID_TOKEN'
        ? '비밀번호 재설정 링크가 올바르지 않거나 만료되었습니다.'
        : authErrorMessage(resultError, '비밀번호를 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      setPending(false);
      return;
    }
    setDone(true);
    setMessage('비밀번호를 변경했습니다. 로그인해 주세요.');
    setPending(false);
  }

  if (invalid || done) {
    return (
      <div className="auth-card">
        <p className={'auth-status' + (error ? ' is-error' : '')} role="status">{message}</p>
        <p className="auth-switch"><a href="/login">로그인</a></p>
        {invalid ? <p className="auth-switch"><a href="/forgot-password">재설정 다시 요청</a></p> : null}
      </div>
    );
  }

  return (
    <form className="auth-card" onSubmit={onSubmit}>
      <label className="auth-field">
        <span>새 비밀번호</span>
        <input type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} />
      </label>
      <button className="btn" type="submit" disabled={pending}>비밀번호 변경</button>
      <p className={'auth-status' + (error ? ' is-error' : '')} role="status">{message}</p>
      <p className="auth-switch"><a href="/login">로그인</a></p>
    </form>
  );
}
