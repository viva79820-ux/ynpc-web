const FOOTER_MARK = '</div><a class="tel"';
const LINKS = [
  ['terms', '<a href="/terms">이용약관</a>'],
  ['privacy', '<a href="/privacy">개인정보 처리방침</a>'],
];

export function withPolicyFooterLinks(html, published) {
  const links = LINKS.filter(([kind]) => published?.[kind]).map(([, link]) => link);
  if (!links.length || !html.includes(FOOTER_MARK)) return html;
  return html.replace(FOOTER_MARK, '<br>' + links.join('　 ') + FOOTER_MARK);
}
