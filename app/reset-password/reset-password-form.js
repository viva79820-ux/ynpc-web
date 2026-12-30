'use client';

import { useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { authErrorMessage } from '../login/auth-errors';
import {
  RESET_PASSWORD_MAX,
  RESET_PASSWORD_MIN,
  resetPasswordLengthMessage,
  resetPasswordMatchMessage,
  resetPasswordSubmitIssue,
} from './reset-password-check';

export default function ResetPasswordForm({ token, invalid }) {
  const [message, setMessage] = useState(invalid ? '비밀번호 재설정 링크가 올바르지 않거나 만료되었습니다.' : '');
  const [error, setError] = useState(Boolean(invalid));
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const lengthMessage = resetPasswordLengthMessage(password);
  const matchMessage = resetPasswordMatchMessage(password, confirm);
  const lengthOk = password.length >= RESET_PASSWORD_MIN && password.length <= RESET_PASSWORD_MAX;
  const matchOk = Boolean(password) && password === confirm;

  async function onSubmit(event) {
    event.preventDefault();
    const issue = resetPasswordSubmitIssue(password, confirm);
    if (issue) {
      setError(true);
      setMessage(issue);
      return;
    }
    setPending(true);
    setError(false);
    setMessage('비밀번호를 변경하는 중입니다.');
    const { error: resultError } = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setPassword('');
    setConfirm('');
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
        <input
          type="password"
          name="password"
          autoComplete="new-password"
          required
          minLength={RESET_PASSWORD_MIN}
          maxLength={RESET_PASSWORD_MAX}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setError(false);
            setMessage('');
          }}
        />
      </label>
      <label className="auth-field">
        <span>새 비밀번호 확인</span>
        <input
          type="password"
          name="passwordConfirm"
          autoComplete="new-password"
          required
          maxLength={RESET_PASSWORD_MAX}
          value={confirm}
          onChange={(event) => {
            setConfirm(event.target.value);
            setError(false);
            setMessage('');
          }}
        />
      </label>
      <p className={'auth-status' + (password && !lengthOk ? ' is-error' : '')} role="status">{lengthMessage}</p>
      {matchMessage ? (
        <p className={'auth-status' + (matchOk ? '' : ' is-error')} role="status">{matchMessage}</p>
      ) : null}
      <button className="btn" type="submit" disabled={pending}>비밀번호 변경</button>
      <p className={'auth-status' + (error ? ' is-error' : '')} role="status">{message}</p>
      <p className="auth-switch"><a href="/login">로그인</a></p>
    </form>
  );
}
