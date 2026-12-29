import { handleInstallationCaseDraftPhotoGet } from './handle-installation-case-draft-photo-get.js';

const results = [];
const draftId = '11111111-1111-4111-8111-111111111111';
const photoPath = `${draftId}/22222222-2222-4222-8222-222222222222.jpg`;
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);

function record(name, ok) {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
}

function fakePool(queryImpl) {
  let connects = 0;
  return {
    connects: () => connects,
    async connect() {
      connects += 1;
      return {
        query: queryImpl,
        release() {},
      };
    },
  };
}

const blockedPool = fakePool(async () => {
  throw new Error('blocked photo get must not query');
});
const unauth = await handleInstallationCaseDraftPhotoGet({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
  readPhoto: async () => jpeg,
  id: draftId,
  index: '0',
});
record('unauthenticated photo get is 401', unauth.status === 401);
record('unauthenticated photo get does not connect', blockedPool.connects() === 0);

const customer = await handleInstallationCaseDraftPhotoGet({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
  readPhoto: async () => jpeg,
  id: draftId,
  index: '0',
});
record('customer photo get is 403', customer.status === 403);
record('customer photo get does not connect', blockedPool.connects() === 0);

const staffPool = fakePool(async () => ({
  rows: [{
    id: draftId,
    status: 'draft',
    title: '초안',
    category: null,
    region: '',
    work_date: null,
    summary: '',
    customer_request: '',
    proposal: '',
    specs: [],
    process: '',
    result: '',
    photo_paths: [photoPath],
    related_product_url: null,
    consent_confirmed: false,
    redaction_confirmed: false,
    updated_at: '2026-12-29T00:00:00.000Z',
  }],
}));
const staff = await handleInstallationCaseDraftPhotoGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
  readPhoto: async (value) => (value === photoPath ? jpeg : null),
  id: draftId,
  index: '0',
});
record('staff draft photo get is 200', staff.status === 200);
record('staff draft photo type is jpeg', staff.headers.get('content-type') === 'image/jpeg');

const missing = await handleInstallationCaseDraftPhotoGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: staffPool,
  headers: {},
  readPhoto: async () => jpeg,
  id: draftId,
  index: '1',
});
record('missing photo index is 404', missing.status === 404);

const publishedPool = fakePool(async () => ({
  rows: [{ id: draftId, status: 'published', photo_paths: [photoPath] }],
}));
const published = await handleInstallationCaseDraftPhotoGet({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: publishedPool,
  headers: {},
  readPhoto: async () => jpeg,
  id: draftId,
  index: '0',
});
record('published case is not a draft photo', published.status === 404);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
