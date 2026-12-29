import { handleInstallationCasePhotoUpload } from './handle-installation-case-photo-upload.js';

const results = [];
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00]);
const caseId = '11111111-1111-4111-8111-111111111111';
const photoPath = `${caseId}/22222222-2222-4222-8222-222222222222.jpg`;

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
const unauth = await handleInstallationCasePhotoUpload({
  requireStaff: async () => ({ ok: false, status: 401 }),
  pool: blockedPool,
  headers: {},
  id: caseId,
  bytes: jpeg,
  savePhoto: async () => {
    throw new Error('unauth must not save a file');
  },
});
record('unauthenticated upload is 401', unauth.status === 401 && unauth.body?.ok === false);
record('unauthenticated upload does not connect', blockedPool.connects() === 0);

const customer = await handleInstallationCasePhotoUpload({
  requireStaff: async () => ({ ok: false, status: 403 }),
  pool: blockedPool,
  headers: {},
  id: caseId,
  bytes: jpeg,
  savePhoto: async () => {
    throw new Error('customer must not save a file');
  },
});
record('customer upload is 403', customer.status === 403 && customer.body?.ok === false);
record('customer upload does not connect', blockedPool.connects() === 0);

const missingFile = await handleInstallationCasePhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: blockedPool,
  headers: {},
  id: caseId,
  bytes: new Uint8Array(),
  savePhoto: async () => ({ photoPath }),
});
record('missing file is 400', missingFile.status === 400 && missingFile.body?.ok === false);

const invalidFile = await handleInstallationCasePhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: blockedPool,
  headers: {},
  id: caseId,
  bytes: gif,
  savePhoto: async () => ({ photoPath }),
});
record('gif upload is 400', invalidFile.status === 400 && invalidFile.body?.ok === false);

let dbWrites = 0;
const failPool = fakePool(async (sql) => {
  const text = String(sql);
  if (text.includes('select id, status from public.installation_cases')) {
    return { rows: [{ id: caseId, status: 'published' }] };
  }
  dbWrites += 1;
  throw new Error('failed file save must not update photo refs');
});
const saveFailed = await handleInstallationCasePhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: failPool,
  headers: {},
  id: caseId,
  bytes: jpeg,
  savePhoto: async () => {
    throw new Error('disk-full');
  },
});
record('file save failure is 500', saveFailed.status === 500 && saveFailed.body?.ok === false);
record('file save failure does not write photo refs', dbWrites === 0);

let savedPublished = false;
const publishedPool = fakePool(async (sql) => {
  const text = String(sql);
  if (text.includes('select id, status from public.installation_cases')) {
    return { rows: [{ id: caseId, status: 'published' }] };
  }
  throw new Error('published upload must not update photo refs');
});
const published = await handleInstallationCasePhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: publishedPool,
  headers: {},
  id: caseId,
  bytes: jpeg,
  savePhoto: async () => {
    savedPublished = true;
    return { photoPath };
  },
});
record(
  'published upload returns path without db photo update',
  published.status === 200 && published.body?.ok === true && published.body?.photoPath === photoPath && savedPublished,
);

const draftPool = fakePool(async () => ({
  rows: [{ id: caseId, status: 'draft' }],
}));
let draftSaved = false;
const draft = await handleInstallationCasePhotoUpload({
  requireStaff: async () => ({ ok: true, status: 200 }),
  pool: draftPool,
  headers: {},
  id: caseId,
  bytes: jpeg,
  savePhoto: async () => {
    draftSaved = true;
    return { photoPath };
  },
});
record('draft case upload is 400', draft.status === 400 && draft.body?.ok === false);
record('draft case upload does not save a file', draftSaved === false);

const failed = results.filter((item) => !item.ok).length;
console.log(`TOTAL ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
