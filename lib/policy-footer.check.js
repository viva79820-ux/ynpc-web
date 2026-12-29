import assert from 'node:assert/strict';
import { withPolicyFooterLinks } from './policy-footer.js';

const footer = '<footer><div class="wrap row"><div><strong>영남컴퓨터</strong><br>대표자 김영우　 사업자등록번호 634-36-01723<br>사업장 주소 대구광역시 중구 종로 45-4, 3층 3928호(종로1가)<br><a href="mailto:mzm79820@gmail.com">mzm79820@gmail.com</a>　 팩스 053-657-2337</div><a class="tel" href="tel:01047882336">010-4788-2336</a></div></footer>';

assert.equal(withPolicyFooterLinks(footer, {}), footer);
assert.equal(withPolicyFooterLinks(footer, { terms: false, privacy: false }), footer);
assert.equal(withPolicyFooterLinks('<p>본문</p>', { terms: true, privacy: true }), '<p>본문</p>');

const termsOnly = withPolicyFooterLinks(footer, { terms: true, privacy: false });
assert.equal(termsOnly.includes('<a href="/terms">이용약관</a>'), true);
assert.equal(termsOnly.includes('/privacy'), false);
assert.equal(termsOnly.includes('mailto:mzm79820@gmail.com'), true);
assert.equal(termsOnly.includes('tel:01047882336'), true);
assert.equal(termsOnly.includes('634-36-01723'), true);

const privacyOnly = withPolicyFooterLinks(footer, { terms: false, privacy: true });
assert.equal(privacyOnly.includes('<a href="/privacy">개인정보 처리방침</a>'), true);
assert.equal(privacyOnly.includes('/terms'), false);

const both = withPolicyFooterLinks(footer, { terms: true, privacy: true });
assert.equal(both.includes('<a href="/terms">이용약관</a>　 <a href="/privacy">개인정보 처리방침</a>'), true);
assert.equal(both.includes('대표자 김영우'), true);
assert.equal(both.includes('팩스 053-657-2337'), true);

console.log('policy-footer.check.js passed');
