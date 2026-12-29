/** 시공사례 공개·비공개 전환. 실패하면 이전 상태를 유지한다. */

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
    specs: specsOf(row.specs),
    process: row.process,
    result: row.result,
    photo_paths: Array.isArray(row.photo_paths) ? row.photo_paths : [],
    related_product_url: row.related_product_url,
    consent_confirmed: row.consent_confirmed === true,
    redaction_confirmed: row.redaction_confirmed === true,
    updated_at: timestamp(row.updated_at),
  };
}

function hasRequiredFields(row) {
  return Boolean(String(row.title || '').trim())
    && Boolean(row.category)
    && Boolean(String(row.process || '').trim());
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

export async function changeInstallationCasePublication(query, { id, nextStatus, photoExists } = {}) {
  if (typeof query !== 'function') fail('CASE_PUBLISH_INVALID', 'DB 실행기가 필요합니다.');
  if (!isUuid(id)) fail('CASE_PUBLISH_INVALID', '사례 ID가 올바르지 않습니다.');
  if (nextStatus !== 'published' && nextStatus !== 'private') {
    fail('CASE_PUBLISH_INVALID', '공개 상태가 올바르지 않습니다.');
  }

  await query('BEGIN');
  try {
    const locked = rowsOf(
      await query(
        `select id, status, title, category, process, photo_paths,
                consent_confirmed, redaction_confirmed
         from public.installation_cases
         where id = $1
         for update`,
        [id],
      ),
    );
    const current = locked[0];
    if (!current) fail('CASE_PUBLISH_MISSING', '시공사례가 없습니다.');

    if (nextStatus === 'published') {
      if (!hasRequiredFields(current)) {
        fail('CASE_PUBLISH_NOT_READY', '필수 항목이 비어 공개할 수 없습니다.');
      }
      if (current.consent_confirmed !== true || current.redaction_confirmed !== true) {
        fail('CASE_PUBLISH_NOT_READY', '공개 동의와 비식별 확인이 필요합니다.');
      }
      const photoPaths = Array.isArray(current.photo_paths) ? current.photo_paths : [];
      if (!photoPaths.length) {
        fail('CASE_PUBLISH_NOT_READY', '저장된 사진이 없습니다.');
      }
      if (typeof photoExists !== 'function') {
        fail('CASE_PUBLISH_NOT_READY', '저장된 사진이 없습니다.');
      }
      for (const photoPath of photoPaths) {
        if (!(await photoExists(photoPath))) {
          fail('CASE_PUBLISH_NOT_READY', '저장된 사진이 없습니다.');
        }
      }
      if (current.status !== 'published') {
        await query(
          `update public.installation_cases set status = 'published' where id = $1`,
          [id],
        );
      }
    } else if (current.status !== 'private') {
      await query(
        `update public.installation_cases set status = 'private' where id = $1`,
        [id],
      );
    }

    const saved = await readSaved(query, id);
    await query('COMMIT');
    return saved;
  } catch (error) {
    try {
      await query('ROLLBACK');
    } catch {
      // 연결이 이미 끊긴 경우에는 원래 오류를 그대로 돌려준다.
    }
    if (error?.code === '23514') {
      fail('CASE_PUBLISH_NOT_READY', '필수 항목이 비어 공개할 수 없습니다.');
    }
    throw error;
  }
}
