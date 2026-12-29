import { handleInstallationCaseDraftGet } from './handle-installation-case-draft-get.js';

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

const draftId = '11111111-1111-4111-8111-111111111111';
const blockedPool = fakePool(async () => {
  throw new Error('blocked draft get must not query');
});
const unauth = await handleInstallationCaseDraftGet({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
  id: draftId,
});
record('unauthenticated draft get is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated draft get does not connect', blockedPool.connects() === 0);

const customer = await handleInstallationCaseDraftGet({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
  id: draftId,
});
record('customer draft get is 403', customer.status === 403 && customer.body?.ok === false);
record('customer draft get does not connect', blockedPool.connects() === 0);

const staffPool = fakePool(async () => ({
  rows: [
    {
      id: draftId,
      status: 'draft',
      title: '저장된 초안',
      category: 'office',
      region: '대구 중구',
      work_date: '2026-12-01',
      summary: '요약',
      customer_request: '요청',
      proposal: '제안',
      specs: [{ name: '본체', description: 'i5', quantity: '1' }],
      process: '설치',
      result: '완료',
      photo_paths: [],
      related_product_url: null,
      consent_confirmed: true,
      redaction_confirmed: false,
      updated_at: '2026-12-29T00:00:00.000Z',
    },
  ],
}));
const staff = await handleInstallationCaseDraftGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
  id: draftId,
});
record('staff draft get is 200', staff.status === 200 && staff.body?.ok === true);
record('staff draft get returns saved title', staff.body?.case?.title === '저장된 초안');
record('staff draft get returns specs', staff.body?.case?.specs?.[0]?.name === '본체');
record('staff draft get releases connection', staffPool.releases() === 1);

const publishedPool = fakePool(async () => ({
  rows: [{ id: draftId, status: 'published', title: '공개' }],
}));
const published = await handleInstallationCaseDraftGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: publishedPool,
  headers: {},
  id: draftId,
});
record('published case is not a draft', published.status === 404 && published.body?.ok === false);

const privatePool = fakePool(async () => ({
  rows: [{ id: draftId, status: 'private', title: '비공개' }],
}));
const hidden = await handleInstallationCaseDraftGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: privatePool,
  headers: {},
  id: draftId,
});
record('private case is not a draft', hidden.status === 404 && hidden.body?.ok === false);

const missingPool = fakePool(async () => ({ rows: [] }));
const missing = await handleInstallationCaseDraftGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: missingPool,
  headers: {},
  id: draftId,
});
record('missing draft is 404', missing.status === 404 && missing.body?.ok === false);

const invalidPool = fakePool(async () => {
  throw new Error('invalid id must not query');
});
const invalid = await handleInstallationCaseDraftGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: invalidPool,
  headers: {},
  id: 'not-a-uuid',
});
record('invalid draft id is 400', invalid.status === 400 && invalid.body?.ok === false);
record('invalid draft id still releases connection', invalidPool.releases() === 1);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
