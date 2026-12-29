import { handleInstallationCaseList } from './handle-installation-case-list.js';
import { normalizeInstallationCaseListQuery } from './list-installation-cases.js';

const results = [];

function record(name, ok) {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
}

function fakePool(queryImpl) {
  let connects = 0;
  let releases = 0;
  return {
    connects: () => connects,
    releases: () => releases,
    async connect() {
      connects += 1;
      return {
        query: queryImpl,
        release() {
          releases += 1;
        },
      };
    },
  };
}

const blockedPool = fakePool(async () => {
  throw new Error('blocked list must not query');
});
const unauth = await handleInstallationCaseList({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
});
record('unauthenticated list is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated list does not connect', blockedPool.connects() === 0);

const customer = await handleInstallationCaseList({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
});
record('customer list is 403', customer.status === 403 && customer.body?.ok === false);
record('customer list does not connect', blockedPool.connects() === 0);

const staffPool = fakePool(async () => ({
  rows: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      title: '초안 사례',
      category: 'office',
      region: '대구 중구',
      work_date: '2026-12-01',
      status: 'draft',
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      title: '공개 사례',
      category: 'store',
      region: '',
      work_date: null,
      status: 'published',
    },
  ],
}));
const staff = await handleInstallationCaseList({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
  status: 'draft',
  title: '초안',
  offset: '0',
});
record('staff list is 200', staff.status === 200 && staff.body?.ok === true);
record('staff list returns draft row', staff.body?.items?.[0]?.status === 'draft');
record('staff list keeps published status', staff.body?.items?.[1]?.status === 'published');
record('staff list releases connection', staffPool.releases() === 1);

const invalidPool = fakePool(async () => {
  throw new Error('invalid list must not query');
});
const invalid = await handleInstallationCaseList({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidPool,
  headers: {},
  status: 'open',
});
record('invalid status is 400', invalid.status === 400 && invalid.body?.ok === false);
record('invalid status still releases connection', invalidPool.releases() === 1);

let badOffset = false;
try {
  normalizeInstallationCaseListQuery({ offset: '1.5' });
} catch (error) {
  badOffset = error?.code === 'CASE_LIST_INVALID';
}
record('invalid offset is rejected', badOffset);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
