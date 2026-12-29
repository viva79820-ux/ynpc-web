const messages = {
  INVALID_EMAIL: '이메일 주소를 확인해 주세요.',
  INVALID_EMAIL_OR_PASSWORD: '이메일 또는 비밀번호를 확인해 주세요.',
  INVALID_PASSWORD: '비밀번호를 확인해 주세요.',
  EMAIL_NOT_VERIFIED: '이메일 확인 후 로그인해 주세요.',
  PASSWORD_TOO_SHORT: '비밀번호는 8자 이상이어야 합니다.',
  PASSWORD_TOO_LONG: '비밀번호가 너무 깁니다.',
  USER_ALREADY_EXISTS: '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  INVALID_TOKEN: '링크가 올바르지 않거나 만료되었습니다.',
  TOKEN_EXPIRED: '링크가 만료되었습니다.',
};

export function authErrorMessage(error, fallback) {
  if (!error) return fallback;
  if (error.status === 503) return '로그인 연결 설정이 필요합니다.';
  if (error.status === 429) return '요청이 많습니다. 잠시 후 다시 시도해 주세요.';
  if (error.code && messages[error.code]) return messages[error.code];
  if (error.status === 403) return messages.EMAIL_NOT_VERIFIED;
  return fallback;
}
