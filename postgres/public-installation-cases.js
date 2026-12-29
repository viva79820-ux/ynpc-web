import { readFile } from 'node:fs/promises';

const publicCasePageSize = 12;
const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');

const sqlText = await readFile(new URL('./queries/public_installation_cases.sql', import.meta.url), 'utf8');
const [listSql, detailSql] = sqlText
  .split(';')
  .map((part) => part.trim())
  .filter(Boolean);

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

function pageNumber(value, fallback) {
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

function searchTitle(value) {
  return String(value || '').trim().replace(/[\\%_*]/g, '\\$&');
}

export async function listPublicInstallationCases(query, options = {}) {
  const category = options.category ? String(options.category) : null;
  const title = searchTitle(options.title);
  const limit = pageNumber(options.limit, publicCasePageSize) || publicCasePageSize;
  const offset = pageNumber(options.offset, 0);
  const rows = rowsOf(await query(listSql, [category, title, limit + 1, offset]));
  return {
    items: rows.slice(0, limit),
    hasMore: rows.length > limit,
  };
}

export async function getPublicInstallationCase(query, id) {
  if (!isUuid(id)) return null;
  const rows = rowsOf(await query(detailSql, [id]));
  return rows[0] || null;
}
