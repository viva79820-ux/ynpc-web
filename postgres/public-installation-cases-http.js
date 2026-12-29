import {
  getPublicInstallationCase,
  listPublicInstallationCases,
} from './public-installation-cases.js';

const publicCasePageSize = 12;
const publicCategories = new Set(['assembly', 'office', 'academy', 'store']);
const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');
const noStore = { 'cache-control': 'no-store' };

function json(body, status) {
  return Response.json(body, { status, headers: noStore });
}

function badRequest() {
  return json({ error: '요청이 올바르지 않습니다.' }, 400);
}

function notFound() {
  return json({ error: '시공사례를 찾을 수 없습니다.' }, 404);
}

function serverError() {
  return json({ error: '시공사례를 불러오지 못했습니다.' }, 500);
}

function timestamp(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  return String(value);
}

function dateOnly(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }
  return String(value).slice(0, 10);
}

function listItem(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    region: row.region,
    summary: row.summary,
    photo_paths: row.photo_paths,
    published_at: timestamp(row.published_at),
  };
}

function detailItem(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    region: row.region,
    work_date: dateOnly(row.work_date),
    customer_request: row.customer_request,
    proposal: row.proposal,
    specs: row.specs,
    process: row.process,
    result: row.result,
    photo_paths: row.photo_paths,
    related_product_url: row.related_product_url,
  };
}

function parseOffset(value) {
  if (value == null || value === '') return 0;
  if (!/^\d+$/.test(value)) return null;
  const offset = Number(value);
  return Number.isSafeInteger(offset) ? offset : null;
}

export async function handlePublicInstallationCaseList(query, request) {
  if (request.method !== 'GET') return badRequest();
  const url = new URL(request.url);
  const category = url.searchParams.get('category') || '';
  const title = url.searchParams.get('title') || '';
  const offset = parseOffset(url.searchParams.get('offset'));
  if (offset == null || title.length > 100) return badRequest();
  if (category && !publicCategories.has(category)) return badRequest();
  try {
    const result = await listPublicInstallationCases(query, {
      category: category || null,
      title,
      limit: publicCasePageSize,
      offset,
    });
    return json({
      items: result.items.map(listItem),
      hasMore: result.hasMore,
    }, 200);
  } catch {
    return serverError();
  }
}

export async function handlePublicInstallationCaseDetail(query, request, id) {
  if (request.method !== 'GET') return badRequest();
  if (!isUuid(id)) return badRequest();
  try {
    const item = await getPublicInstallationCase(query, id);
    if (!item) return notFound();
    return json(detailItem(item), 200);
  } catch {
    return serverError();
  }
}
