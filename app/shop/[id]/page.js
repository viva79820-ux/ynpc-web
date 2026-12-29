import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import LegacyScript from '../../../components/legacy-script';
import { readHome, requestSiteChrome } from '../../../lib/legacy-html';
import { isPostgresShopConfigured, isPostgresShopSource, shopQuery } from '../../../lib/shop-source';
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
  if (isPostgresShopSource()) {
    await connection();
    const loaded = await loadPostgresDetail(id);
    if (!loaded) return { title: '상품을 찾을 수 없습니다 | 영남컴퓨터' };
    return { title: loaded.product.shortName + ' | 영남컴퓨터' };
  }
  const product = getSampleProduct(id);
  if (!product) return { title: '상품을 찾을 수 없습니다 | 영남컴퓨터' };
  return { title: product.shortName + ' | 영남컴퓨터' };
}

export default async function ShopDetailPage({ params }) {
  await connection();
  const { id } = await params;
  const postgres = isPostgresShopSource();
  const loaded = postgres ? await loadPostgresDetail(id) : null;
  const product = postgres ? loaded?.product : getSampleProduct(id);
  if (!product) notFound();

  const chrome = await requestSiteChrome(await readHome());
  const header = chrome.header.replace('href="/shop">쇼핑</a>', 'href="/shop" aria-current="page">쇼핑</a>');

  return (
    <>
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.icons + header }} />
      <ShopDetail
        key={product.id}
        product={product}
        photoSrc={postgres ? shopPhotoSrc(product.id) : product.hasPhoto ? photo.src : null}
        photoSrcs={postgres ? product.photoSrcs : undefined}
        relatedPhotoSrc={postgres ? null : photo.src}
        relatedProducts={postgres ? loaded.related : undefined}
      />
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.footer + chrome.phone }} />
      <div className={styles.barSpace} aria-hidden="true" />
      <LegacyScript src="/app.js" />
    </>
  );
}
