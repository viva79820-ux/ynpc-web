import { connection } from 'next/server';
import LegacyScript from '../../components/legacy-script';
import { readHome, requestSiteChrome } from '../../lib/legacy-html';
import { isPostgresShopConfigured, isPostgresShopSource, shopQuery } from '../../lib/shop-source';
import { listPublicShopProducts } from '../../postgres/public-shop-products';
import ShopCatalog from './_grid/catalog';
import { listProductFromPublicRow } from './from-postgres';
import './_grid/shop-grid.css';

export const metadata = {
  title: '쇼핑 | 영남컴퓨터',
};

async function postgresCatalog() {
  if (!isPostgresShopConfigured()) {
    return { products: [], loadError: '쇼핑 상품을 준비 중입니다.' };
  }
  try {
    const rows = await listPublicShopProducts(shopQuery());
    return { products: rows.map(listProductFromPublicRow), loadError: '' };
  } catch {
    return { products: [], loadError: '쇼핑 상품을 불러오지 못했습니다.' };
  }
}

export default async function ShopPage() {
  await connection();
  const chrome = await requestSiteChrome(await readHome());
  const header = chrome.header
    .replaceAll('href="/#top"', 'href="/"')
    .replace('href="/shop"', 'href="/shop" aria-current="page"');
  const postgres = isPostgresShopSource();
  const catalog = postgres ? await postgresCatalog() : null;

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: chrome.icons + header }} />
      {postgres ? (
        <ShopCatalog products={catalog.products} preview={false} loadError={catalog.loadError} />
      ) : (
        <ShopCatalog />
      )}
      <div dangerouslySetInnerHTML={{ __html: chrome.footer + chrome.phone }} />
      <LegacyScript src="/app.js" />
    </>
  );
}
