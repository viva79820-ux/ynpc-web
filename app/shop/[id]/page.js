import { notFound } from 'next/navigation';
import LegacyScript from '../../../components/legacy-script';
import { readHome, siteChrome } from '../../../lib/legacy-html';
import { WHITE_PC_ID, getPublicProduct } from '../white-pc';
import ShopDetail from './detail';
import styles from './detail.module.css';
import photo from './white-pc.webp';

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ id: WHITE_PC_ID }];
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const product = getPublicProduct(id);
  if (!product) return { title: '상품을 찾을 수 없습니다 | 영남컴퓨터' };
  return { title: product.shortName + ' | 영남컴퓨터' };
}

export default async function ShopDetailPage({ params }) {
  const { id } = await params;
  const product = getPublicProduct(id);
  if (!product) notFound();

  const chrome = siteChrome(await readHome());
  const header = chrome.header.replace('href="/shop">쇼핑</a>', 'href="/shop" aria-current="page">쇼핑</a>');

  return (
    <>
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.icons + header }} />
      <ShopDetail product={product} photoSrc={photo.src} />
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.footer + chrome.phone }} />
      <div className={styles.barSpace} aria-hidden="true" />
      <LegacyScript src="/app.js" />
    </>
  );
}
