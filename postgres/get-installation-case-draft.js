/** 직원 시공사례 초안 조회. 공개 상세와 운영 DB 연결은 하지 않는다. */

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

function draftCase(row) {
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

export async function getInstallationCaseDraft(query, id) {
  if (typeof query !== 'function') fail('CASE_DRAFT_INVALID', 'DB 실행기가 필요합니다.');
  const caseId = String(id ?? '');
  if (!isUuid(caseId)) fail('CASE_DRAFT_INVALID', '사례 ID가 올바르지 않습니다.');

  const rows = rowsOf(
    await query(
      `select ${CASE_COLUMNS.join(', ')}
       from public.installation_cases
       where id = $1`,
      [caseId],
    ),
  );
  const row = rows[0];
  if (!row || row.status !== 'draft') fail('CASE_DRAFT_NOT_FOUND', '초안을 찾을 수 없습니다.');
  return draftCase(row);
}
