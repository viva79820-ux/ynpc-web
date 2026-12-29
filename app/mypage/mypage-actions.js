'use client';

import { useState } from 'react';
import { authClient } from '../../lib/auth-client';

export default function MypageActions() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  async function onSignOut() {
    setPending(true);
    setMessage('로그아웃 중입니다.');
    await authClient.signOut();
    window.location.href = '/login';
  }

  return (
    <>
      <p className="auth-switch"><a href="/forgot-password">비밀번호 재설정</a></p>
      <button className="btn" type="button" onClick={onSignOut} disabled={pending}>로그아웃</button>
      <p className="auth-status" role="status">{message}</p>
    </>
  );
}
