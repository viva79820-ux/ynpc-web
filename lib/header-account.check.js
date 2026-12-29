import assert from 'node:assert/strict';
import { withAccountLinks } from './header-account.js';

const guest = '<div class="header-actions"><a class="btn" href="tel:01047882336">전화 상담</a><a href="/login">로그인</a><a href="/signup">회원가입</a></div>';

assert.equal(withAccountLinks(guest, null), guest);
assert.equal(withAccountLinks('<p>본문</p>', { staff: true }), '<p>본문</p>');

const customer = withAccountLinks(guest, { staff: false });
assert.match(customer, /<summary>프로필<\/summary>/);
assert.match(customer, /href="\/mypage"/);
assert.match(customer, /data-account-logout>로그아웃/);
assert.doesNotMatch(customer, /href="\/(login|signup|staff)/);

const staff = withAccountLinks(guest, { staff: true });
assert.match(staff, /href="\/staff">판매관리/);
assert.match(staff, /href="\/staff\/products\/new">상품 등록/);
assert.match(staff, /href="tel:01047882336"/);
assert.doesNotMatch(staff, /href="\/(login|signup)/);

console.log('header-account.check.js passed');
