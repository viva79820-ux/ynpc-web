import assert from 'node:assert/strict';
import { withAccountLinks } from './header-account.js';

const guest = '<div class="header-actions"><a class="btn" href="tel:01047882336">전화 상담</a><a href="/login">로그인</a><a href="/signup">회원가입</a></div>';

assert.equal(withAccountLinks(guest, false), guest);
assert.equal(
  withAccountLinks(guest, true),
  '<div class="header-actions"><a class="btn" href="tel:01047882336">전화 상담</a><a href="/mypage">마이페이지</a></div>',
);
assert.equal(withAccountLinks('<p>본문</p>', true), '<p>본문</p>');

console.log('header-account.check.js passed');
