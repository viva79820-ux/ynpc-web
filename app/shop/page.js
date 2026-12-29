import LegacyScript from '../../components/legacy-script';
import { readHome, requestSiteChrome } from '../../lib/legacy-html';
import ShopCatalog from './_grid/catalog';
import './_grid/shop-grid.css';

export const metadata = {
  title: '쇼핑 | 영남컴퓨터',
};

export default async function ShopPage() {
  const chrome = await requestSiteChrome(await readHome());
  const header = chrome.header
    .replaceAll('href="/#top"', 'href="/"')
    .replace('href="/shop"', 'href="/shop" aria-current="page"');

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: chrome.icons + header }} />
      <ShopCatalog />
      <div dangerouslySetInnerHTML={{ __html: chrome.footer + chrome.phone }} />
      <LegacyScript src="/app.js" />
    </>
  );
}
