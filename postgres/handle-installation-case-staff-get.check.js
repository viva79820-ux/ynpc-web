import { handleInstallationCaseStaffGet } from './handle-installation-case-staff-get.js';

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

const caseId = '11111111-1111-4111-8111-111111111111';
const blockedPool = fakePool(async () => {
  throw new Error('blocked staff get must not query');
});
const unauth = await handleInstallationCaseStaffGet({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
  id: caseId,
});
record('unauthenticated staff get is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated staff get does not connect', blockedPool.connects() === 0);

const customer = await handleInstallationCaseStaffGet({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
  id: caseId,
});
record('customer staff get is 403', customer.status === 403 && customer.body?.ok === false);
record('customer staff get does not connect', blockedPool.connects() === 0);

const publishedPool = fakePool(async () => ({
  rows: [
    {
      id: caseId,
      status: 'published',
      title: '공개 사례',
      category: 'office',
      region: '대구 중구',
      work_date: '2026-12-01',
      summary: '요약',
      customer_request: '요청',
      proposal: '제안',
      specs: [],
      process: '설치',
      result: '완료',
      photo_paths: [],
      related_product_url: null,
      consent_confirmed: true,
      redaction_confirmed: true,
      updated_at: '2026-12-29T00:00:00.000Z',
    },
  ],
}));
const published = await handleInstallationCaseStaffGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: publishedPool,
  headers: {},
  id: caseId,
});
record('staff published get is 200', published.status === 200 && published.body?.ok === true);
record('staff published get returns published status', published.body?.case?.status === 'published');
record('staff published get releases connection', publishedPool.releases() === 1);

const missingPool = fakePool(async () => ({ rows: [] }));
const missing = await handleInstallationCaseStaffGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: missingPool,
  headers: {},
  id: caseId,
});
record('missing staff case is 404', missing.status === 404 && missing.body?.ok === false);

const invalidPool = fakePool(async () => {
  throw new Error('invalid id must not query');
});
const invalid = await handleInstallationCaseStaffGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidPool,
  headers: {},
  id: 'not-a-uuid',
});
record('invalid staff id is 400', invalid.status === 400 && invalid.body?.ok === false);
record('invalid staff id still releases connection', invalidPool.releases() === 1);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
