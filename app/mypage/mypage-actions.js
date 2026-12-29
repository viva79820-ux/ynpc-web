'use client';

import { useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { authErrorMessage } from '../login/auth-errors';

export default function MypageActions({ allowDelete = false }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function onSignOut() {
    setPending(true);
    setError(false);
    setMessage('로그아웃 중입니다.');
    await authClient.signOut();
    window.location.href = '/login';
  }

  function onStartDelete() {
    setConfirming(true);
    setError(false);
    setMessage('');
  }

  function onCancelDelete() {
    setConfirming(false);
    setError(false);
    setMessage('');
  }

  async function onDelete(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = form.password.value;
    if (!password) {
      setError(true);
      setMessage('탈퇴하려면 현재 비밀번호를 입력해 주세요.');
      return;
    }
    setPending(true);
    setError(false);
    setMessage('탈퇴 처리 중입니다.');
    const { error: resultError } = await authClient.deleteUser({ password });
    form.password.value = '';
    if (resultError) {
      setError(true);
      setMessage(resultError.status === 401
        ? '로그인이 필요합니다.'
        : resultError.code === 'INVALID_PASSWORD'
          ? '비밀번호를 확인해 주세요.'
          : authErrorMessage(resultError, resultError.message || '탈퇴하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      setPending(false);
      return;
    }
    window.location.href = '/login';
  }

  return (
    <>
      <p className="auth-switch"><a href="/forgot-password">비밀번호 재설정</a></p>
      <button className="btn" type="button" onClick={onSignOut} disabled={pending}>로그아웃</button>
      {allowDelete ? (confirming ? (
        <form className="auth-withdraw" onSubmit={onDelete}>
          <p className="lead">탈퇴하면 계정 정보가 삭제되고 다시 로그인할 수 없습니다. 현재 비밀번호를 입력한 뒤 탈퇴를 확인해 주세요.</p>
          <label className="auth-field">
            <span>현재 비밀번호</span>
            <input type="password" name="password" autoComplete="current-password" required />
          </label>
          <button className="btn" type="submit" disabled={pending}>탈퇴 확인</button>
          <button className="btn" type="button" onClick={onCancelDelete} disabled={pending}>취소</button>
        </form>
      ) : (
        <button className="btn" type="button" onClick={onStartDelete} disabled={pending}>회원 탈퇴</button>
      )) : null}
      <p className={'auth-status' + (error ? ' is-error' : '')} role="status">{message}</p>
    </>
  );
}
