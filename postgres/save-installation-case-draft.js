/** 시공사례 임시저장. 공개·비공개 전환과 운영 DB 연결은 하지 않는다. */

import { randomUUID } from 'node:crypto';

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');
const CATEGORIES = ['assembly', 'office', 'academy', 'store'];
const PHOTO_PATH = /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/;
const HTTPS_URL = /^https:\/\/[^\s]+$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const CASE_COLUMNS = [
  'id',
  'status',
  'title',
  'category',
  'region',
  'work_date',
  'summary',
  'customer_request',
  'proposal',
  'specs',
  'process',
  'result',
  'photo_paths',
  'related_product_url',
  'consent_confirmed',
  'redaction_confirmed',
  'updated_at',
];

function fail(message, code = 'CASE_DRAFT_INVALID') {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

function text(value) {
  return String(value ?? '').trim();
}

function limitedText(value, max, label) {
  const raw = text(value);
  if (raw.length > max) fail(`${label}은 ${max}자까지 저장합니다.`);
  return raw;
}

function optionalCategory(value) {
  const raw = text(value);
  if (!raw) return null;
  if (!CATEGORIES.includes(raw)) fail('작업 유형이 올바르지 않습니다.');
  return raw;
}

function optionalDate(value) {
  if (value == null || value === '') return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (!DATE_ONLY.test(raw)) fail('작업일이 올바르지 않습니다.');
  const [year, month, day] = raw.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    fail('작업일이 올바르지 않습니다.');
  }
  return raw;
}

function optionalUrl(value) {
  const raw = text(value);
  if (!raw) return null;
  if (raw.length > 2048 || !HTTPS_URL.test(raw)) fail('관련 상품 주소가 올바르지 않습니다.');
  return raw;
}

function flag(value) {
  if (value == null || value === '') return false;
  if (value === true || value === false) return value;
  fail('공개 전 확인 값이 올바르지 않습니다.');
}

function normalizeSpecs(value) {
  if (value == null) return [];
  if (!Array.isArray(value)) fail('납품 사양이 올바르지 않습니다.');
  if (value.length > 20) fail('납품 사양은 최대 20줄까지 등록합니다.');
  return value.map((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) fail('납품 사양이 올바르지 않습니다.');
    const name = limitedText(row.name, 60, '사양 구분');
    const description = limitedText(row.description, 300, '납품 사양');
    const quantity = limitedText(row.quantity, 40, '수량');
    return { name, description, quantity };
  }).filter((row) => row.name || row.description || row.quantity);
}

export function normalizePhotoPaths(value, caseId) {
  if (value == null) return null;
  if (!Array.isArray(value)) fail('사진 참조가 올바르지 않습니다.');
  if (value.length > 10) fail('사진은 대표 사진을 포함해 최대 10장까지 등록합니다.');
  const paths = [];
  const seen = new Set();
  for (const item of value) {
    const path = text(item);
    if (!path || !PHOTO_PATH.test(path) || path.split('/')[0] !== caseId) {
      fail('사진 참조가 올바르지 않습니다.');
    }
    if (seen.has(path)) fail('사진 참조가 중복되었습니다.');
    seen.add(path);
    paths.push(path);
  }
  return paths;
}

export function normalizeInstallationCaseFields(input = {}) {
  const id = input.id == null || input.id === '' ? null : String(input.id);
  if (id !== null && !isUuid(id)) fail('사례 ID가 올바르지 않습니다.');
  return {
    id,
    title: limitedText(input.title, 100, '제목'),
    category: optionalCategory(input.category),
    region: limitedText(input.region, 60, '지역'),
    workDate: optionalDate(input.work_date),
    summary: limitedText(input.summary, 120, '한 줄 요약'),
    customerRequest: limitedText(input.customer_request, 3000, '고객 요청'),
    proposal: limitedText(input.proposal, 3000, '제안 이유'),
    specs: normalizeSpecs(input.specs),
    process: limitedText(input.process, 5000, '작업 과정'),
    result: limitedText(input.result, 3000, '설치 결과'),
    photoPaths: input.photo_paths,
    relatedProductUrl: optionalUrl(input.related_product_url),
    consentConfirmed: flag(input.consent_confirmed),
    redactionConfirmed: flag(input.redaction_confirmed),
  };
}

export function normalizeInstallationCaseDraft(input = {}) {
  if (input.status != null && input.status !== '' && input.status !== 'draft') {
    fail('임시저장은 초안 상태만 저장합니다.');
  }
  return normalizeInstallationCaseFields(input);
}

function dateOnly(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(value).slice(0, 10);
}

function timestamp(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  return String(value);
}

function publicCase(row) {
  return {
    id: row.id,
    status: row.status,
    title: row.title,
    category: row.category,
    region: row.region,
    work_date: dateOnly(row.work_date),
    summary: row.summary,
    customer_request: row.customer_request,
    proposal: row.proposal,
    specs: row.specs,
    process: row.process,
    result: row.result,
    photo_paths: row.photo_paths,
    related_product_url: row.related_product_url,
    consent_confirmed: row.consent_confirmed,
    redaction_confirmed: row.redaction_confirmed,
    updated_at: timestamp(row.updated_at),
  };
}

async function readSaved(query, caseId) {
  const rows = rowsOf(
    await query(
      `select ${CASE_COLUMNS.join(', ')}
       from public.installation_cases
       where id = $1`,
      [caseId],
    ),
  );
  return publicCase(rows[0]);
}

export async function saveInstallationCaseDraft(query, input = {}) {
  if (typeof query !== 'function') fail('DB 실행기가 필요합니다.');
  const draft = normalizeInstallationCaseDraft(input);

  await query('BEGIN');
  try {
    let caseId = draft.id;
    let photoPaths;
    if (caseId) {
      const existing = rowsOf(
        await query(
          'select id, status, photo_paths from public.installation_cases where id = $1 for update',
          [caseId],
        ),
      );
      if (!existing[0]) fail('저장할 시공사례가 없습니다.', 'CASE_DRAFT_MISSING');
      if (existing[0].status !== 'draft') fail('임시저장은 초안 사례만 수정합니다.');
      photoPaths = draft.photoPaths == null
        ? existing[0].photo_paths
        : normalizePhotoPaths(draft.photoPaths, caseId);
      await query(
        `update public.installation_cases set
           status = 'draft',
           title = $2,
           category = $3,
           region = $4,
           work_date = $5,
           summary = $6,
           customer_request = $7,
           proposal = $8,
           specs = $9::jsonb,
           process = $10,
           result = $11,
           photo_paths = $12,
           related_product_url = $13,
           consent_confirmed = $14,
           redaction_confirmed = $15
         where id = $1 and status = 'draft'`,
        [
          caseId,
          draft.title,
          draft.category,
          draft.region,
          draft.workDate,
          draft.summary,
          draft.customerRequest,
          draft.proposal,
          JSON.stringify(draft.specs),
          draft.process,
          draft.result,
          photoPaths,
          draft.relatedProductUrl,
          draft.consentConfirmed,
          draft.redactionConfirmed,
        ],
      );
    } else {
      caseId = randomUUID();
      photoPaths = normalizePhotoPaths(draft.photoPaths ?? [], caseId);
      await query(
        `insert into public.installation_cases (
           id, status, title, category, region, work_date, summary,
           customer_request, proposal, specs, process, result, photo_paths,
           related_product_url, consent_confirmed, redaction_confirmed
         ) values (
           $1, 'draft', $2, $3, $4, $5, $6,
           $7, $8, $9::jsonb, $10, $11, $12,
           $13, $14, $15
         )`,
        [
          caseId,
          draft.title,
          draft.category,
          draft.region,
          draft.workDate,
          draft.summary,
          draft.customerRequest,
          draft.proposal,
          JSON.stringify(draft.specs),
          draft.process,
          draft.result,
          photoPaths,
          draft.relatedProductUrl,
          draft.consentConfirmed,
          draft.redactionConfirmed,
        ],
      );
    }

    const saved = await readSaved(query, caseId);
    await query('COMMIT');
    return saved;
  } catch (error) {
    try {
      await query('ROLLBACK');
    } catch {
      // 연결이 이미 끊긴 경우에는 원래 오류를 그대로 돌려준다.
    }
    throw error;
  }
}
