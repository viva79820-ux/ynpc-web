import { getAuthPool } from './auth-pool.js';
import { isCasePhotoStorageConfigured } from './installation-case-photo.js';

function present(name) {
  return Boolean(process.env[name] && String(process.env[name]).trim());
}

export function isPostgresCasesConfigured() {
  return process.env.YNPC_CASES_SOURCE === 'postgres' && present('DATABASE_URL');
}

export function isPostgresCasePhotosConfigured() {
  return isPostgresCasesConfigured() && isCasePhotoStorageConfigured();
}

export function casePhotoRoot() {
  return String(process.env.YNPC_CASE_PHOTO_DIR || '').trim();
}

export function casesPreparingResponse() {
  return Response.json(
    { error: '시공사례를 준비 중입니다.' },
    { status: 503, headers: { 'cache-control': 'no-store' } },
  );
}

export function casesQuery() {
  const pool = getAuthPool();
  return (sql, params) => pool.query(sql, params);
}
