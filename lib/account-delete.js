// Better Auth allows a fresh session to delete without a password. This shop always requires the current password.
export function deleteAccountPassword(body) {
  if (!body || typeof body !== 'object') return '';
  return typeof body.password === 'string' ? body.password : '';
}

export function deleteAccountPasswordMissing(body) {
  return deleteAccountPassword(body) === '';
}

export function deleteAccountAuthBody(body) {
  const next = { password: deleteAccountPassword(body) };
  if (typeof body?.callbackURL === 'string' && body.callbackURL) {
    next.callbackURL = body.callbackURL;
  }
  return next;
}

export function deleteAccountPasswordResponse() {
  return Response.json({
    message: '탈퇴하려면 현재 비밀번호를 입력해 주세요.',
  }, { status: 400 });
}

export function deleteAccountSessionResponse() {
  return Response.json({
    message: '로그인이 필요합니다.',
  }, { status: 401 });
}

export function deleteAccountCallbackResponse() {
  return Response.json({
    message: '탈퇴하려면 현재 비밀번호를 입력해 주세요.',
  }, { status: 400 });
}

export function deleteAccountUnavailableResponse() {
  return Response.json({
    message: '탈퇴 설정이 필요합니다.',
  }, { status: 503 });
}
