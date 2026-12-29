import assert from 'node:assert/strict';
import {
  allowLocalStaffGrant,
  grantStaffEmail,
  grantStaffMessages,
  grantStaffRole,
} from './grant-staff.js';

assert.equal(grantStaffEmail([]), '');
assert.equal(grantStaffEmail(['--']), '');
assert.equal(grantStaffEmail(['a@example.test', 'b@example.test']), '');
assert.equal(grantStaffEmail(['not-an-email']), '');
assert.equal(grantStaffEmail([' staff@example.test ']), 'staff@example.test');
assert.equal(grantStaffEmail(['--', 'Staff@Example.TEST']), 'staff@example.test');

const previousVercel = process.env.VERCEL;
delete process.env.VERCEL;
assert.equal(allowLocalStaffGrant(), true);
process.env.VERCEL = '1';
assert.equal(allowLocalStaffGrant(), false);
if (previousVercel === undefined) delete process.env.VERCEL;
else process.env.VERCEL = previousVercel;

function fakeQuery(handlers) {
  return async (sql, params) => handlers.shift()(sql, params);
}

const missing = await grantStaffRole(fakeQuery([
  async () => ({ rowCount: 0, rows: [] }),
]), 'missing@example.test');
assert.deepEqual(missing, {
  ok: false,
  changed: false,
  message: grantStaffMessages.missing,
});

const unverified = await grantStaffRole(fakeQuery([
  async () => ({
    rowCount: 1,
    rows: [{ id: 'u1', emailVerified: false, role: 'customer' }],
  }),
]), 'wait@example.test');
assert.deepEqual(unverified, {
  ok: false,
  changed: false,
  message: grantStaffMessages.unverified,
});

const already = await grantStaffRole(fakeQuery([
  async () => ({
    rowCount: 1,
    rows: [{ id: 'u2', emailVerified: true, role: 'staff' }],
  }),
]), 'staff@example.test');
assert.deepEqual(already, {
  ok: true,
  changed: false,
  message: grantStaffMessages.already,
});

const granted = await grantStaffRole(fakeQuery([
  async () => ({
    rowCount: 1,
    rows: [{ id: 'u3', emailVerified: true, role: 'customer' }],
  }),
  async (sql, params) => {
    assert.match(sql, /role = 'staff'/);
    assert.deepEqual(params, ['u3', 'staff@example.test']);
    return { rowCount: 1, rows: [] };
  },
]), 'staff@example.test');
assert.deepEqual(granted, {
  ok: true,
  changed: true,
  message: grantStaffMessages.granted,
});

console.log('grant-staff.check.js passed');
