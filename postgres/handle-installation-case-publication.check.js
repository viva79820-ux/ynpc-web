import assert from 'node:assert/strict';
import { handleInstallationCasePublication } from './handle-installation-case-publication.js';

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
      throw new Error('publication check must not borrow a connection');
    },
  };
}

const unauthPool = fakePool();
const unauth = await handleInstallationCasePublication({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: unauthPool,
  headers: {},
  id: caseId,
  nextStatus: 'published',
  photoExists: async () => true,
});
record('unauthenticated publish is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated publish does not connect', unauthPool.connects() === 0);

const customerPool = fakePool();
const customer = await handleInstallationCasePublication({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: customerPool,
  headers: {},
  id: caseId,
  nextStatus: 'private',
});
record('customer private is 403', customer.status === 403 && customer.body?.ok === false);
record('customer private does not connect', customerPool.connects() === 0);

const invalidPool = fakePool();
const invalid = await handleInstallationCasePublication({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidPool,
  headers: {},
  id: 'not-a-uuid',
  nextStatus: 'published',
  photoExists: async () => true,
});
record('invalid id is 400', invalid.status === 400 && invalid.body?.ok === false);
record('invalid id does not connect', invalidPool.connects() === 0);

const missingPhotoPool = fakePool();
const missingPhoto = await handleInstallationCasePublication({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: missingPhotoPool,
  headers: {},
  id: caseId,
  nextStatus: 'published',
});
record(
  'publish without photo checker is 503',
  missingPhoto.status === 503 && missingPhoto.body?.ok === false,
);
record('publish without photo checker does not connect', missingPhotoPool.connects() === 0);

const privateWithoutPhotoPool = fakePool();
const privateWithoutPhoto = await handleInstallationCasePublication({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: privateWithoutPhotoPool,
  headers: {},
  id: caseId,
  nextStatus: 'private',
});
record(
  'private without photo checker still connects',
  privateWithoutPhoto.status === 500 && privateWithoutPhotoPool.connects() === 1,
);

console.log(`handle-installation-case-publication.check.js passed ${passed}`);
