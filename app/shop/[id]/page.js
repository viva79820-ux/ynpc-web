import { notFound } from 'next/navigation';
import LegacyScript from '../../../components/legacy-script';
import { readHome, requestSiteChrome } from '../../../lib/legacy-html';
import ShopDetail from './detail';
import styles from './detail.module.css';
import { getSampleProduct } from './sample';
import photo from './white-pc.webp';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const product = getSampleProduct(id);
  if (!product) return { title: '상품을 찾을 수 없습니다 | 영남컴퓨터' };
  return { title: product.shortName + ' | 영남컴퓨터' };
}

export default async function ShopDetailPage({ params }) {
  const { id } = await params;
  const product = getSampleProduct(id);
  if (!product) notFound();

  const chrome = await requestSiteChrome(await readHome());
  const header = chrome.header.replace('href="/shop">쇼핑</a>', 'href="/shop" aria-current="page">쇼핑</a>');

  return (
    <>
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.icons + header }} />
      <ShopDetail
        key={product.id}
        product={product}
        photoSrc={product.hasPhoto ? photo.src : null}
        relatedPhotoSrc={photo.src}
      />
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.footer + chrome.phone }} />
      <div className={styles.barSpace} aria-hidden="true" />
      <LegacyScript src="/app.js" />
    </>
  );
}
