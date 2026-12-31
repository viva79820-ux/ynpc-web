import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import LegacyScript from '../../../components/legacy-script';
import { readHome, requestSiteChrome } from '../../../lib/legacy-html';
import { allowsSampleShopProducts, isPostgresShopConfigured, isPostgresShopSource, shopQuery } from '../../../lib/shop-source';
import { getPublicShopProduct, listPublicShopProducts } from '../../../postgres/public-shop-products';
import ShopDetail from './detail';
import styles from './detail.module.css';
import { getSampleProduct } from './sample';
import {
  detailProductFromPublicRow,
  relatedProductsFromPublicRows,
  shopPhotoSrc,
} from '../from-postgres';
import photo from './white-pc.webp';
import { getPublicProduct } from '../white-pc';

function localDetail(id) {
  const publicProduct = getPublicProduct(id);
  if (publicProduct) {
    return { product: { ...publicProduct, hasPhoto: true, photoThumbs: false }, related: [] };
  }
  if (!isPostgresShopSource() && allowsSampleShopProducts()) {
    return { product: getSampleProduct(id) };
  }
  return null;
}

async function loadPostgresDetail(id) {
  if (!isPostgresShopConfigured()) return null;
  try {
    const query = shopQuery();
    const row = await getPublicShopProduct(query, id);
    if (!row) return null;
    const list = await listPublicShopProducts(query);
    return {
      product: detailProductFromPublicRow(row),
      related: relatedProductsFromPublicRows(list, String(row.id)),
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  let loaded = localDetail(id);
  if (!loaded && isPostgresShopSource()) {
    await connection();
    loaded = await loadPostgresDetail(id);
  }
  const product = loaded?.product;
  if (!product) return { title: '상품을 찾을 수 없습니다 | 영남컴퓨터' };
  return { title: product.shortName + ' | 영남컴퓨터' };
}

export default async function ShopDetailPage({ params }) {
  await connection();
  const { id } = await params;
  const fallback = localDetail(id);
  const postgres = !fallback && isPostgresShopSource();
  const loaded = postgres ? await loadPostgresDetail(id) : fallback;
  const product = loaded?.product;
  if (!product) notFound();

  const chrome = await requestSiteChrome(await readHome());
  const header = chrome.header.replace('href="/shop">쇼핑</a>', 'href="/shop" aria-current="page">쇼핑</a>');
  const contactMailto = chrome.footer.match(/\bhref="(mailto:[^"?]+)"/)?.[1];

  return (
    <>
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.icons + header }} />
      <ShopDetail
        key={product.id}
        product={product}
        contactMailto={contactMailto}
        photoSrc={postgres ? shopPhotoSrc(product.id) : product.hasPhoto ? photo.src : null}
        photoSrcs={postgres ? product.photoSrcs : undefined}
        relatedPhotoSrc={postgres ? null : photo.src}
        relatedProducts={loaded.related}
      />
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.footer + chrome.phone }} />
      <div className={styles.barSpace} aria-hidden="true" />
      <LegacyScript src="/app.js" />
    </>
  );
}
