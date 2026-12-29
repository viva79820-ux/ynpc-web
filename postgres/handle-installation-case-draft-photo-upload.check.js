import { handleInstallationCaseDraftPhotoUpload } from './handle-installation-case-draft-photo-upload.js';

const results = [];
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00]);
const draftId = '11111111-1111-4111-8111-111111111111';
const photoPath = `${draftId}/22222222-2222-4222-8222-222222222222.jpg`;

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
  throw new Error('blocked photo upload must not query');
});
const unauth = await handleInstallationCaseDraftPhotoUpload({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
  id: draftId,
  bytes: jpeg,
  savePhoto: async () => {
    throw new Error('unauth must not save a file');
  },
});
record('unauthenticated upload is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated upload does not connect', blockedPool.connects() === 0);

const customer = await handleInstallationCaseDraftPhotoUpload({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
  id: draftId,
  bytes: jpeg,
  savePhoto: async () => {
    throw new Error('customer must not save a file');
  },
});
record('customer upload is 403', customer.status === 403 && customer.body?.ok === false);
record('customer upload does not connect', blockedPool.connects() === 0);

const missingFile = await handleInstallationCaseDraftPhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: blockedPool,
  headers: {},
  id: draftId,
  bytes: new Uint8Array(),
  savePhoto: async () => ({ photoPath }),
});
record('missing file is 400', missingFile.status === 400 && missingFile.body?.ok === false);

const invalidFile = await handleInstallationCaseDraftPhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: blockedPool,
  headers: {},
  id: draftId,
  bytes: gif,
  savePhoto: async () => ({ photoPath }),
});
record('gif upload is 400', invalidFile.status === 400 && invalidFile.body?.ok === false);

let savedAfterLimit = false;
const limitPool = fakePool(async (sql) => {
  if (String(sql).includes('select id, status, photo_paths')) {
    return {
      rows: [{
        id: draftId,
        status: 'draft',
        photo_paths: Array.from({ length: 10 }, (_, index) =>
          `${draftId}/33333333-3333-4333-8333-3333333333${String(index).padStart(2, '0')}.jpg`),
      }],
    };
  }
  throw new Error('limit upload must not write photo refs');
});
const overLimit = await handleInstallationCaseDraftPhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: limitPool,
  headers: {},
  id: draftId,
  bytes: jpeg,
  savePhoto: async () => {
    savedAfterLimit = true;
    return { photoPath };
  },
});
record('eleventh photo is 400', overLimit.status === 400 && overLimit.body?.ok === false);
record('eleventh photo does not save a file', savedAfterLimit === false);

let dbWrites = 0;
const failPool = fakePool(async (sql) => {
  const text = String(sql);
  if (text.includes('select id, status, photo_paths') && !text.includes('for update')) {
    return { rows: [{ id: draftId, status: 'draft', photo_paths: [] }] };
  }
  dbWrites += 1;
  throw new Error('failed file save must not update photo refs');
});
const saveFailed = await handleInstallationCaseDraftPhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: failPool,
  headers: {},
  id: draftId,
  bytes: jpeg,
  savePhoto: async () => {
    throw new Error('disk-full');
  },
});
record('file save failure is 500', saveFailed.status === 500 && saveFailed.body?.ok === false);
record('file save failure does not write photo refs', dbWrites === 0);

const publishedPool = fakePool(async () => ({
  rows: [{ id: draftId, status: 'published', photo_paths: [] }],
}));
const published = await handleInstallationCaseDraftPhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: publishedPool,
  headers: {},
  id: draftId,
  bytes: jpeg,
  savePhoto: async () => ({ photoPath }),
});
record('published case upload is 404', published.status === 404 && published.body?.ok === false);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
