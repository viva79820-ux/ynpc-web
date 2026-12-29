import { mkdir } from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const output = new URL('../public/assets/', import.meta.url);

function readUrl(value, name) {
  if (!value) return '';
  const url = new URL(value);
  const loopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if ((url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) ||
      url.username || url.password || url.search || url.hash) {
    throw new Error(name + ' 주소를 확인해 주세요.');
  }
  return url.origin;
}

const supabaseUrl = readUrl(process.env.YNPC_SUPABASE_URL, 'YNPC_SUPABASE_URL');
const publishableKey = process.env.YNPC_SUPABASE_PUBLISHABLE_KEY || '';
const shopUrl = readUrl(process.env.YNPC_SHOP_URL, 'YNPC_SHOP_URL');
const casesSource = (process.env.YNPC_CASES_SOURCE || '').trim();
if (publishableKey && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
  throw new Error('YNPC_SUPABASE_PUBLISHABLE_KEY에는 공개용 publishable 키가 필요합니다.');
}
if (Boolean(supabaseUrl) !== Boolean(publishableKey)) {
  throw new Error('Supabase 주소와 공개용 키를 함께 설정해 주세요.');
}

await mkdir(output, { recursive: true });
await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: {
    'cases': 'case-src/public.js',
    'staff-cases': 'case-src/staff.js',
  },
  outdir: fileURLToPath(output),
  bundle: true,
  splitting: true,
  format: 'esm',
  target: ['es2022'],
  minify: true,
  define: {
    YNPC_CONFIG: JSON.stringify({ supabaseUrl, publishableKey, shopUrl, casesSource }),
  },
});
