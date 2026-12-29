const GUEST_LINKS = '<a href="/login">로그인</a><a href="/signup">회원가입</a>';
export function accountMenu({ staff = false } = {}) {
  return `<details class="account-menu" data-account-menu>
    <summary>프로필</summary>
    <div class="account-menu-panel">
      <a href="/mypage">마이페이지</a>
      ${staff ? '<a href="/staff">판매관리</a><a href="/staff/products/new">상품 등록</a>' : ''}
      <button type="button" data-account-logout>로그아웃</button>
      <p class="account-menu-status" role="status" hidden></p>
    </div>
  </details>`;
}

export function withAccountLinks(html, account) {
  return account ? html.replace(GUEST_LINKS, accountMenu(account)) : html;
}
