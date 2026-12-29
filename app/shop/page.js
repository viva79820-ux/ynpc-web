import LegacyScript from '../../components/legacy-script';
import { readHome, siteChrome } from '../../lib/legacy-html';
import { WHITE_PC, formatWon } from './white-pc';
import photo from './[id]/white-pc.webp';
import './_grid/shop-grid.css';

export const metadata = {
  title: '쇼핑 | 영남컴퓨터',
};

export default async function ShopPage() {
  const chrome = siteChrome(await readHome());
  const header = chrome.header
    .replaceAll('href="/#top"', 'href="/"')
    .replace('href="/shop"', 'href="/shop" aria-current="page"');

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: chrome.icons + header }} />
      <div className="shop-page">
        <div className="soft preview-title">
          <div className="wrap">
            <p className="crumbs">
              <a href="/">홈</a>
              <span aria-hidden="true">›</span>
              <span>쇼핑</span>
            </p>
            <div className="title-line">
              <h1>쇼핑</h1>
            </div>
            <p className="page-note">구매는 전화로 문의해 주세요. 재고와 배송·반품 조건은 상담으로 안내합니다.</p>
          </div>
        </div>
        <div className="wrap catalog">
          <section className="product-section" aria-labelledby="all-products">
            <h2 id="all-products">전체 상품</h2>
            <div className="preview-grid">
              <article className="product-card">
                <span className="card-photo has-image">
                  <img src={photo.src} alt={WHITE_PC.photoAlt} />
                  <span className="card-photo-note">{WHITE_PC.listPhotoNote}</span>
                </span>
                <div className="card-body">
                  <div className="product-tags">
                    <span className="card-type">{WHITE_PC.category}</span>
                  </div>
                  <h3>
                    <a className="product-link" href={WHITE_PC.href}>
                      {WHITE_PC.shortName}
                    </a>
                  </h3>
                  <p className="product-spec">{WHITE_PC.spec}</p>
                  <p className="product-info">
                    <span className="product-price">{formatWon(WHITE_PC.price)}</span>
                    <span className="stock">{WHITE_PC.stock}</span>
                  </p>
                  <a className="btn" href="tel:01047882336" aria-label={WHITE_PC.shortName + ' 구매 상담'}>
                    구매 상담
                  </a>
                </div>
              </article>
            </div>
          </section>
        </div>
        <div className="policy">
          <dl className="wrap policy-list" aria-label="구매 안내">
            <div>
              <dt>배송비</dt>
              <dd>상담으로 안내</dd>
            </div>
            <div>
              <dt>교환·반품</dt>
              <dd>상담으로 안내</dd>
            </div>
            <div>
              <dt>보증 기간</dt>
              <dd>상담으로 안내</dd>
            </div>
          </dl>
        </div>
      </div>
      <div dangerouslySetInnerHTML={{ __html: chrome.footer + chrome.phone }} />
      <LegacyScript src="/app.js" />
    </>
  );
}
