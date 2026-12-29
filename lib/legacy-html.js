import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { connection } from 'next/server';
import { readPolicyDoc } from './policy-docs.js';
import { withPolicyFooterLinks } from './policy-footer.js';
import { applyAccountHeader } from './session-page.js';

const caseFiles = {
  cases: 'cases.html',
  'case-detail': 'case-detail.html',
  'staff-cases': 'staff-cases.html',
  'staff-case-edit': 'staff-case-edit.html',
};

export async function readHome() {
  return readFile(path.join(process.cwd(), 'index.html'), 'utf8');
}

export async function readCasePage(name) {
  const filename = caseFiles[name];
  if (!filename) throw new Error('알 수 없는 시공사례 화면입니다.');
  return readFile(path.join(process.cwd(), 'case-pages', filename), 'utf8');
}

function extract(html, pattern, label) {
  const match = html.match(pattern);
  if (!match) throw new Error(label + '을 찾지 못했습니다.');
  return match[0];
}

export function homeBody(html) {
  return extract(html, /<body>[\s\S]*<\/body>/, '홈 본문')
    .replace(/^<body>/, '')
    .replace(/<\/body>$/, '')
    .replace(/<script src="\/app\.js"><\/script>/, '');
}

export function homeJsonLd(html) {
  return extract(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, '홈 구조화 데이터')
    .replace(/^<script type="application\/ld\+json">/, '')
    .replace(/<\/script>$/, '');
}

export function siteChrome(homeHtml, { currentCases = false } = {}) {
  let header = extract(homeHtml, /<header>[\s\S]*?<\/header>/, '공통 헤더')
    .replaceAll('href="#', 'href="/#')
    .replace(' onclick="toggle(false)"', '')
    .replace('src="assets/', 'src="/assets/');
  if (currentCases) {
    header = header.replace('href="/cases"', 'href="/cases" aria-current="page"');
  }
  return {
    header,
    footer: extract(homeHtml, /<footer>[\s\S]*?<\/footer>/, '공통 푸터'),
    phone: extract(homeHtml, /<dialog id="consult"[\s\S]*?<\/dialog>/, '전화 상담 창'),
    icons: extract(homeHtml, /<svg style="display:none">[\s\S]*?<\/svg>/, '공통 아이콘'),
  };
}

export async function applyPolicyFooter(html) {
  await connection();
  const [terms, privacy] = await Promise.all([
    readPolicyDoc('terms'),
    readPolicyDoc('privacy'),
  ]);
  return withPolicyFooterLinks(html, {
    terms: Boolean(terms),
    privacy: Boolean(privacy),
  });
}

export async function requestSiteChrome(homeHtml, options) {
  const chrome = siteChrome(homeHtml, options);
  return {
    ...chrome,
    header: await applyAccountHeader(chrome.header),
    footer: await applyPolicyFooter(chrome.footer),
  };
}

export async function caseDocument(name, { publicChrome = false, currentCases = false } = {}) {
  const page = await readCasePage(name);
  const bodyClass = (page.match(/<body class="([^"]+)"/) || [])[1] || '';
  let body = extract(page, /<body[^>]*>[\s\S]*<\/body>/, name + ' 본문')
    .replace(/^<body[^>]*>/, '')
    .replace(/<\/body>$/, '')
    .replace(/<script type="module" src="\/assets\/[^"]+"><\/script>/, '');

  if (publicChrome) {
    const chrome = await requestSiteChrome(await readHome(), { currentCases });
    body = chrome.icons + body
      .replace('<!-- site-header -->', () => chrome.header)
      .replace('<!-- site-footer -->', () => chrome.footer)
      .replace('<!-- phone-dialog -->', () => chrome.phone);
  }

  return { body, bodyClass };
}

export async function preparingDocument(title, message) {
  const chrome = await requestSiteChrome(await readHome());
  return [
    chrome.icons,
    chrome.header.replaceAll('href="/#top"', 'href="/"'),
    '<main class="wrap" style="padding:58px 0 72px">',
    '<h1>' + title + '</h1>',
    '<p class="lead" style="margin:16px 0 24px;color:#51647c">' + message + '</p>',
    '<a class="btn" href="tel:01047882336">전화 상담 010-4788-2336</a>',
    '</main>',
    chrome.footer,
    chrome.phone,
  ].join('');
}
