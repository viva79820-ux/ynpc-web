const GUEST_LINKS = '<a href="/login">로그인</a><a href="/signup">회원가입</a>';
const SIGNED_IN_LINKS = '<a href="/mypage">마이페이지</a>';

export function withAccountLinks(html, signedIn) {
  if (!signedIn) return html;
  return html.replace(GUEST_LINKS, SIGNED_IN_LINKS);
}
