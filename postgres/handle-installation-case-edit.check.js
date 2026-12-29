import assert from 'node:assert/strict';
import { handleInstallationCaseEdit } from './handle-installation-case-edit.js';

const caseId = '11111111-1111-4111-8111-111111111111';
let passed = 0;

function record(name, ok) {
  assert.equal(ok, true, name);
  passed += 1;
}

function fakePool() {
  let connects = 0;
  return {
    connects: () => connects,
    async connect() {
      connects += 1;
      throw new Error('edit check must not borrow a connection');
    },
  };
}

const unauthPool = fakePool();
const unauth = await handleInstallationCaseEdit({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: unauthPool,
  headers: {},
  id: caseId,
  input: { title: '수정' },
  photoExists: async () => true,
});
record('unauthenticated edit is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated edit does not connect', unauthPool.connects() === 0);

const customerPool = fakePool();
const customer = await handleInstallationCaseEdit({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: customerPool,
  headers: {},
  id: caseId,
  input: { title: '수정' },
  photoExists: async () => true,
});
record('customer edit is 403', customer.status === 403 && customer.body?.ok === false);
record('customer edit does not connect', customerPool.connects() === 0);

const invalidPool = fakePool();
const invalid = await handleInstallationCaseEdit({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidPool,
  headers: {},
  id: 'not-a-uuid',
  input: { title: '수정' },
  photoExists: async () => true,
});
record('invalid id is 400', invalid.status === 400 && invalid.body?.ok === false);
record('invalid id does not connect', invalidPool.connects() === 0);

const mismatchPool = fakePool();
const mismatch = await handleInstallationCaseEdit({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: mismatchPool,
  headers: {},
  id: caseId,
  input: { id: '22222222-2222-4222-8222-222222222222', title: '수정' },
  photoExists: async () => true,
});
record('mismatched body id is 400', mismatch.status === 400 && mismatch.body?.ok === false);
record('mismatched body id does not connect', mismatchPool.connects() === 0);

console.log(`handle-installation-case-edit.check.js passed ${passed}`);
