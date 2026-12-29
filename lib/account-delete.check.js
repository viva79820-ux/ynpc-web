import assert from 'node:assert/strict';
import {
  deleteAccountAuthBody,
  deleteAccountPassword,
  deleteAccountPasswordMissing,
} from './account-delete.js';

assert.equal(deleteAccountPasswordMissing(null), true);
assert.equal(deleteAccountPasswordMissing({}), true);
assert.equal(deleteAccountPasswordMissing({ password: '' }), true);
assert.equal(deleteAccountPasswordMissing({ password: '   ' }), false);
assert.equal(deleteAccountPasswordMissing({ token: 'abc' }), true);
assert.equal(deleteAccountPasswordMissing({ password: 'password1' }), false);
assert.equal(deleteAccountPassword({ password: ' password1 ' }), ' password1 ');
assert.equal(deleteAccountPassword({ password: 1 }), '');
assert.deepEqual(deleteAccountAuthBody({
  password: ' password1 ',
  token: 'abc',
  userId: 'other',
  callbackURL: '/login',
}), {
  password: ' password1 ',
  callbackURL: '/login',
});
assert.deepEqual(deleteAccountAuthBody({ token: 'abc' }), { password: '' });

console.log('account-delete.check.js passed');
