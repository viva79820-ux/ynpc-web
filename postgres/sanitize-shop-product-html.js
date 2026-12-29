/** 상품 상세 HTML. 서버에서 허용 태그만 남긴다. 공개 화면 연결은 하지 않는다. */

import sanitizeHtml from 'sanitize-html';

export const SHOP_DETAIL_HTML_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'colgroup',
  'col',
];

export const SHOP_DETAIL_HTML_ATTRIBUTES = {
  th: ['colspan', 'rowspan'],
  td: ['colspan', 'rowspan'],
};

// script·style 기본 목록을 유지하고, 실행·외부 요청 태그의 내용도 버린다.
const NON_TEXT_TAGS = [
  'script',
  'style',
  'textarea',
  'option',
  'xmp',
  'noscript',
  'iframe',
  'object',
  'embed',
  'template',
  'svg',
  'math',
  'video',
  'audio',
  'canvas',
  'map',
  'form',
  'select',
  'picture',
  'source',
  'track',
  'link',
  'meta',
  'base',
];

export function sanitizeShopProductHtml(html) {
  return sanitizeHtml(String(html ?? ''), {
    allowedTags: SHOP_DETAIL_HTML_TAGS,
    allowedAttributes: SHOP_DETAIL_HTML_ATTRIBUTES,
    allowedSchemes: [],
    allowProtocolRelative: false,
    nonTextTags: NON_TEXT_TAGS,
  });
}
