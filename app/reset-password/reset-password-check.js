export const RESET_PASSWORD_MIN = 8;
export const RESET_PASSWORD_MAX = 128;

export function resetPasswordLengthMessage(password) {
  if (password.length > RESET_PASSWORD_MAX) return '비밀번호가 너무 깁니다.';
  if (password.length < RESET_PASSWORD_MIN) return '비밀번호는 8자 이상이어야 합니다.';
  return '비밀번호는 8자 이상입니다.';
}

export function resetPasswordMatchMessage(password, confirm) {
  if (!password && !confirm) return '';
  if (password === confirm) return '새 비밀번호가 일치합니다.';
  return '새 비밀번호가 일치하지 않습니다.';
}

export function resetPasswordSubmitIssue(password, confirm) {
  if (!password || !confirm) return '새 비밀번호와 확인을 입력해 주세요.';
  if (password.length < RESET_PASSWORD_MIN) return '비밀번호는 8자 이상이어야 합니다.';
  if (password.length > RESET_PASSWORD_MAX) return '비밀번호가 너무 깁니다.';
  if (password !== confirm) return '새 비밀번호가 일치하지 않습니다.';
  return '';
}
