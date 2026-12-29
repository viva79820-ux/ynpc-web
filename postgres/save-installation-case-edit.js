/** 공개·비공개 시공사례 본문·사진 수정. 상태와 발행 시각은 유지한다. */

import {
  normalizeInstallationCaseFields,
  normalizePhotoPaths,
} from './save-installation-case-draft.js';

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');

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
  'published_at',
];

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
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

function specsOf(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function staffCase(row) {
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
    specs: specsOf(row.specs),
    process: row.process,
    result: row.result,
    photo_paths: Array.isArray(row.photo_paths) ? row.photo_paths : [],
    related_product_url: row.related_product_url,
    consent_confirmed: row.consent_confirmed === true,
    redaction_confirmed: row.redaction_confirmed === true,
    updated_at: timestamp(row.updated_at),
    published_at: timestamp(row.published_at),
  };
}

function hasRequiredFields(fields) {
  return Boolean(String(fields.title || '').trim())
    && Boolean(fields.category)
    && Boolean(String(fields.process || '').trim());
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
  return staffCase(rows[0]);
}

async function requirePhotoFiles(photoPaths, photoExists) {
  if (!photoPaths.length) return;
  if (typeof photoExists !== 'function') {
    fail('CASE_EDIT_PHOTOS', '사진 저장 설정이 필요합니다.');
  }
  for (const photoPath of photoPaths) {
    if (!(await photoExists(photoPath))) {
      fail('CASE_EDIT_NOT_READY', '저장된 사진이 없습니다.');
    }
  }
}

export async function saveInstallationCaseEdit(query, { id, input, photoExists } = {}) {
  if (typeof query !== 'function') fail('CASE_EDIT_INVALID', 'DB 실행기가 필요합니다.');
  if (!isUuid(id)) fail('CASE_EDIT_INVALID', '사례 ID가 올바르지 않습니다.');

  let fields;
  try {
    fields = normalizeInstallationCaseFields({ ...(input || {}), id });
  } catch (error) {
    if (error?.code === 'CASE_DRAFT_INVALID') {
      fail('CASE_EDIT_INVALID', error.message);
    }
    throw error;
  }

  await query('BEGIN');
  try {
    const locked = rowsOf(
      await query(
        `select id, status, photo_paths
         from public.installation_cases
         where id = $1
         for update`,
        [id],
      ),
    );
    const current = locked[0];
    if (!current) fail('CASE_EDIT_MISSING', '시공사례가 없습니다.');
    if (current.status !== 'published' && current.status !== 'private') {
      fail('CASE_EDIT_INVALID', '공개·비공개 사례만 수정합니다.');
    }

    let photoPaths = Array.isArray(current.photo_paths) ? current.photo_paths : [];
    if (fields.photoPaths != null) {
      try {
        photoPaths = normalizePhotoPaths(fields.photoPaths, id);
      } catch (error) {
        if (error?.code === 'CASE_DRAFT_INVALID') {
          fail('CASE_EDIT_INVALID', error.message);
        }
        throw error;
      }
    }

    if (current.status === 'published') {
      if (!hasRequiredFields(fields)) {
        fail('CASE_EDIT_NOT_READY', '필수 항목이 비어 공개 사례를 저장할 수 없습니다.');
      }
      if (fields.consentConfirmed !== true || fields.redactionConfirmed !== true) {
        fail('CASE_EDIT_NOT_READY', '공개 동의와 비식별 확인이 필요합니다.');
      }
      if (!photoPaths.length) {
        fail('CASE_EDIT_NOT_READY', '저장된 사진이 없습니다.');
      }
      await requirePhotoFiles(photoPaths, photoExists);
    } else if (fields.photoPaths != null) {
      await requirePhotoFiles(photoPaths, photoExists);
    }

    await query(
      `update public.installation_cases set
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
         related_product_url = $12,
         consent_confirmed = $13,
         redaction_confirmed = $14,
         photo_paths = $15
       where id = $1 and status = $16`,
      [
        id,
        fields.title,
        fields.category,
        fields.region,
        fields.workDate,
        fields.summary,
        fields.customerRequest,
        fields.proposal,
        JSON.stringify(fields.specs),
        fields.process,
        fields.result,
        fields.relatedProductUrl,
        fields.consentConfirmed,
        fields.redactionConfirmed,
        photoPaths,
        current.status,
      ],
    );

    const saved = await readSaved(query, id);
    if (saved.status !== current.status) {
      fail('CASE_EDIT_INVALID', '공개 상태를 바꾸지 못했습니다.');
    }
    if (JSON.stringify(saved.photo_paths) !== JSON.stringify(photoPaths)) {
      fail('CASE_EDIT_INVALID', '사진 참조를 저장하지 못했습니다.');
    }
    await query('COMMIT');
    return saved;
  } catch (error) {
    try {
      await query('ROLLBACK');
    } catch {
      // 연결이 이미 끊긴 경우에는 원래 오류를 그대로 돌려준다.
    }
    if (error?.code === '23514') {
      fail('CASE_EDIT_NOT_READY', '필수 항목이 비어 공개 사례를 저장할 수 없습니다.');
    }
    throw error;
  }
}
