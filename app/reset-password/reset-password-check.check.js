import assert from 'node:assert/strict';
import {
  resetPasswordLengthMessage,
  resetPasswordMatchMessage,
  resetPasswordSubmitIssue,
} from './reset-password-check.js';

assert.equal(resetPasswordLengthMessage(''), '비밀번호는 8자 이상이어야 합니다.');
assert.equal(resetPasswordLengthMessage('1234567'), '비밀번호는 8자 이상이어야 합니다.');
assert.equal(resetPasswordLengthMessage('12345678'), '비밀번호는 8자 이상입니다.');
assert.equal(resetPasswordLengthMessage(' '.repeat(8)), '비밀번호는 8자 이상입니다.');
assert.equal(resetPasswordLengthMessage('a'.repeat(128)), '비밀번호는 8자 이상입니다.');
assert.equal(resetPasswordLengthMessage('a'.repeat(129)), '비밀번호가 너무 깁니다.');

assert.equal(resetPasswordMatchMessage('', ''), '');
assert.equal(resetPasswordMatchMessage('abcdefgh', ''), '새 비밀번호가 일치하지 않습니다.');
assert.equal(resetPasswordMatchMessage('abcdefgh', 'abcdefgH'), '새 비밀번호가 일치하지 않습니다.');
assert.equal(resetPasswordMatchMessage('abcdefgh', 'abcdefgh'), '새 비밀번호가 일치합니다.');
assert.equal(resetPasswordMatchMessage(' abcdefg', 'abcdefg '), '새 비밀번호가 일치하지 않습니다.');
assert.equal(resetPasswordMatchMessage(' abcdefg', ' abcdefg'), '새 비밀번호가 일치합니다.');

assert.equal(resetPasswordSubmitIssue('', ''), '새 비밀번호와 확인을 입력해 주세요.');
assert.equal(resetPasswordSubmitIssue('abcdefgh', ''), '새 비밀번호와 확인을 입력해 주세요.');
assert.equal(resetPasswordSubmitIssue('', 'abcdefgh'), '새 비밀번호와 확인을 입력해 주세요.');
assert.equal(resetPasswordSubmitIssue('1234567', '1234567'), '비밀번호는 8자 이상이어야 합니다.');
assert.equal(resetPasswordSubmitIssue('a'.repeat(129), 'a'.repeat(129)), '비밀번호가 너무 깁니다.');
assert.equal(resetPasswordSubmitIssue('abcdefgh', 'abcdefgH'), '새 비밀번호가 일치하지 않습니다.');
assert.equal(resetPasswordSubmitIssue(' abcdefg', 'abcdefg '), '새 비밀번호가 일치하지 않습니다.');
assert.equal(resetPasswordSubmitIssue(' abcdefg', ' abcdefg'), '');
assert.equal(resetPasswordSubmitIssue('abcdefgh', 'abcdefgh'), '');

console.log('reset-password-check: 22 passed');
