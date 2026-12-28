import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const output = new URL('../dist/', import.meta.url);
const root = new URL('../', import.meta.url);
const read = (name) => readFile(new URL(name, root), 'utf8');
const write = (name, text) => writeFile(new URL(name, output), text);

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
if (publishableKey && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
  throw new Error('YNPC_SUPABASE_PUBLISHABLE_KEY에는 공개용 publishable 키가 필요합니다.');
}
if (Boolean(supabaseUrl) !== Boolean(publishableKey)) {
  throw new Error('Supabase 주소와 공개용 키를 함께 설정해 주세요.');
}

await rm(output, { recursive: true, force: true });
await mkdir(output);
await cp(new URL('assets/', root), new URL('assets/', output), { recursive: true });
for (const filename of ['index.html', 'style.css', 'app.js', 'robots.txt', 'sitemap.xml',
  'google5691fca4c884c9b8.html', 'naver114411e4d5b934c0c1e117882888e203.html']) {
  await cp(new URL(filename, root), new URL(filename, output));
}

const home = await read('index.html');
const siteHeader = home.match(/<header>[\s\S]*?<\/header>/)[0]
  .replaceAll('href="#', 'href="/#')
  .replace(' onclick="toggle(false)"', '')
  .replace('src="assets/', 'src="/assets/')
  .replace('href="/cases"', 'href="/cases" aria-current="page"');
const phoneDialog = home.match(/<dialog id="consult"[\s\S]*?<\/dialog>/)[0];
const siteFooter = home.match(/<footer>[\s\S]*?<\/footer>/)[0];
for (const name of ['cases', 'case-detail', 'staff-cases', 'staff-case-edit']) {
  const html = await read('case-pages/' + name + '.html');
  await write(name + '.html', html
    .replace('<!-- site-header -->', () => siteHeader)
    .replace('<!-- site-footer -->', () => siteFooter)
    .replace('<!-- phone-dialog -->', () => phoneDialog));
}

await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: {
    'cases': 'case-src/public.js',
    'staff-cases': 'case-src/staff.js',
  },
  outdir: fileURLToPath(new URL('assets/', output)),
  bundle: true,
  splitting: true,
  format: 'esm',
  target: ['es2022'],
  minify: true,
  define: {
    YNPC_CONFIG: JSON.stringify({ supabaseUrl, publishableKey, shopUrl }),
  },
});
