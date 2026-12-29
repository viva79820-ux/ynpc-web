import { getAuthPool } from './auth-pool.js';

function present(name) {
  return Boolean(process.env[name] && String(process.env[name]).trim());
}

export function isPostgresShopSource() {
  return process.env.YNPC_SHOP_SOURCE === 'postgres';
}

export function isPostgresShopConfigured() {
  return isPostgresShopSource() && present('DATABASE_URL');
}

export function shopQuery() {
  const pool = getAuthPool();
  return (sql, params) => pool.query(sql, params);
}
