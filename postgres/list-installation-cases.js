/** 직원 시공사례 목록 조회. 공개 목록과 운영 DB 연결은 하지 않는다. */

const STATUSES = new Set(['draft', 'published', 'private']);
const PAGE_SIZE = 20;

const LIST_SQL = `
select id, title, category, region, work_date, status
from public.installation_cases
where ($1::text is null or status = $1)
  and ($2::text = '' or title ilike '%' || $2 || '%')
order by updated_at desc, id desc
limit $3 offset $4
`;

function fail(message) {
  const error = new Error(message);
  error.code = 'CASE_LIST_INVALID';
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

function searchTitle(value) {
  return String(value || '').trim().replace(/[\\%_*]/g, '\\$&');
}

function parseOffset(value) {
  if (value == null || value === '') return 0;
  if (!/^\d+$/.test(String(value))) return null;
  const offset = Number(value);
  return Number.isSafeInteger(offset) ? offset : null;
}

function listItem(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    region: row.region,
    work_date: dateOnly(row.work_date),
    status: row.status,
  };
}

export function normalizeInstallationCaseListQuery(options = {}) {
  const status = options.status == null || options.status === '' ? null : String(options.status);
  if (status && !STATUSES.has(status)) fail('상태 값이 올바르지 않습니다.');
  const rawTitle = String(options.title || '').trim();
  if (rawTitle.length > 100) fail('제목 검색은 100자까지입니다.');
  const offset = parseOffset(options.offset);
  if (offset == null) fail('목록 위치가 올바르지 않습니다.');
  return { status, title: searchTitle(rawTitle), offset };
}

export async function listInstallationCases(query, options = {}) {
  if (typeof query !== 'function') fail('DB 실행기가 필요합니다.');
  const filters = normalizeInstallationCaseListQuery(options);
  const rows = rowsOf(
    await query(LIST_SQL, [filters.status, filters.title, PAGE_SIZE + 1, filters.offset]),
  );
  return {
    items: rows.slice(0, PAGE_SIZE).map(listItem),
    hasMore: rows.length > PAGE_SIZE,
  };
}
