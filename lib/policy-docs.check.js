import assert from 'node:assert/strict';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { hasEmptyItems, policyDocPath, publishablePolicy, readPolicyDoc } from './policy-docs.js';
import { readSignupPolicies } from './signup-consent.js';

assert.equal(hasEmptyItems('본문'), false);
assert.equal(hasEmptyItems('신고번호 {통신판매업신고번호}'), true);
assert.equal(hasEmptyItems('{ }'), true);
assert.equal(hasEmptyItems('보유 기간 [확정 필요]'), true);
assert.equal(hasEmptyItems('[확정 필요: 시행일]'), true);

assert.equal(publishablePolicy(null), null);
assert.equal(publishablePolicy({ approved: false, version: '1', effectiveDate: '2026-12-29', body: '본문' }), null);
assert.equal(publishablePolicy({ approved: true, version: '', effectiveDate: '2026-12-29', body: '본문' }), null);
assert.equal(publishablePolicy({ approved: true, version: '1', effectiveDate: '', body: '본문' }), null);
assert.equal(publishablePolicy({ approved: true, version: '1', effectiveDate: '2026-12-29', body: '' }), null);
assert.equal(publishablePolicy({
  approved: true,
  version: '1',
  effectiveDate: '2026-12-29',
  body: '문의 {이메일}',
}), null);
assert.equal(publishablePolicy({
  approved: true,
  version: '1',
  effectiveDate: '2026-12-29',
  body: '보유 기간 [확정 필요]',
}), null);

const ready = publishablePolicy({
  approved: true,
  version: ' review-1 ',
  effectiveDate: ' 2026-12-29 ',
  body: '첫 문단\n\n둘째 문단',
});
assert.deepEqual(ready, {
  version: 'review-1',
  effectiveDate: '2026-12-29',
  paragraphs: ['첫 문단', '둘째 문단'],
});

const originalDirectory = process.cwd();
const reviewDirectory = await mkdtemp(path.join(await realpath(tmpdir()), 'ynpc-policy-check-'));
try {
  process.chdir(reviewDirectory);
  const dir = path.join(reviewDirectory, 'policy');
  await mkdir(dir);
  assert.equal(await readPolicyDoc('terms'), null);
  assert.equal(policyDocPath('terms'), path.join(process.cwd(), 'policy', 'terms.json'));
  assert.equal(policyDocPath('privacy'), path.join(process.cwd(), 'policy', 'privacy.json'));
  assert.equal(policyDocPath('other'), '');

  await writeFile(path.join(dir, 'terms.json'), JSON.stringify({
    approved: true,
    version: 'review-1',
    effectiveDate: '2026-12-29',
    body: '가짜 이용약관',
  }));
  await writeFile(path.join(dir, 'privacy.json'), JSON.stringify({
    approved: true,
    version: 'review-1',
    effectiveDate: '2026-12-29',
    body: '빈 자리 {이메일}',
  }));

  assert.equal((await readPolicyDoc('terms')).version, 'review-1');
  assert.equal(await readPolicyDoc('privacy'), null);
  assert.equal(await readSignupPolicies(), null);
  assert.equal(await readPolicyDoc('other'), null);

  await writeFile(path.join(dir, 'privacy.json'), JSON.stringify({
    approved: true,
    version: 'review-2',
    effectiveDate: '2026-12-30',
    body: '가짜 개인정보 처리방침',
  }));
  const both = await readSignupPolicies();
  assert.equal(both.terms.version, 'review-1');
  assert.equal(both.privacy.version, 'review-2');
  console.log('policy-docs.check.js passed');
} finally {
  process.chdir(originalDirectory);
  await rm(reviewDirectory, { recursive: true, force: true });
}
