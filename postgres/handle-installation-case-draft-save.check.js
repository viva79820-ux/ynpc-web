import assert from 'node:assert/strict';
import { handleInstallationCaseDraftSave } from './handle-installation-case-draft-save.js';
import { normalizeInstallationCaseDraft } from './save-installation-case-draft.js';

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
      throw new Error('draft-save check must not borrow a connection');
    },
  };
}

const unauthPool = fakePool();
const unauth = await handleInstallationCaseDraftSave({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: unauthPool,
  headers: {},
  input: { title: '초안' },
});
record('unauthenticated save is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated save does not connect', unauthPool.connects() === 0);

const customerPool = fakePool();
const customer = await handleInstallationCaseDraftSave({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: customerPool,
  headers: {},
  input: { title: '초안' },
});
record('customer save is 403', customer.status === 403 && customer.body?.ok === false);
record('customer save does not connect', customerPool.connects() === 0);

const empty = normalizeInstallationCaseDraft({});
record('empty draft keeps blank title', empty.title === '');
record('empty draft keeps null category', empty.category === null);
record('empty draft keeps empty specs', Array.isArray(empty.specs) && empty.specs.length === 0);

let invalidCategory = false;
try {
  normalizeInstallationCaseDraft({ category: 'shop' });
} catch (error) {
  invalidCategory = error?.code === 'CASE_DRAFT_INVALID';
}
record('invalid category is rejected', invalidCategory);

let invalidStatus = false;
try {
  normalizeInstallationCaseDraft({ status: 'published' });
} catch (error) {
  invalidStatus = error?.code === 'CASE_DRAFT_INVALID';
}
record('published status is rejected', invalidStatus);

let invalidDate = false;
try {
  normalizeInstallationCaseDraft({ work_date: '2026-02-31' });
} catch (error) {
  invalidDate = error?.code === 'CASE_DRAFT_INVALID';
}
record('invalid work date is rejected', invalidDate);

console.log(`passed ${passed}`);
