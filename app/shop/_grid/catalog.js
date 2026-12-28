'use client';

import { useMemo, useState } from 'react';
import whitePcPhoto from '../[id]/white-pc.webp';
import { CATEGORIES, SAMPLE_PRODUCTS, productMatches } from './products';

const SECTIONS = [
  { id: 'recommended', title: '추천 상품', pick: (product) => product.recommended },
  { id: 'new-products', title: '신상품', pick: (product) => product.isNew },
  { id: 'all-products', title: '전체 상품', pick: () => true },
];

function ProductCard({ product }) {
  const showWhitePcPhoto = product.key === 'white-gaming';
  return (
    <article className="product-card">
      {showWhitePcPhoto ? (
        <span className="card-photo has-image">
          <img src={whitePcPhoto.src} alt={product.photo} />
          <span className="card-photo-note">AI 예상 이미지</span>
        </span>
      ) : (
        <span className="card-photo">{product.photo}</span>
      )}
      <div className="card-body">
        <div className="product-tags">
          <span className="card-type">{product.categoryLabel}</span>
          <span className="example-mark">예시</span>
        </div>
        <h3>
          <a className="product-link" href={product.href}>{product.name}</a>
        </h3>
        <p className="product-spec">{product.spec}</p>
        <p className="product-info">
          <span className="product-price">{product.price}</span>
          <span className={product.soldOut ? 'stock sold-out' : 'stock'}>{product.stock}</span>
        </p>
        <a
          className={product.soldOut ? 'btn secondary' : 'btn'}
          href="tel:01047882336"
          aria-label={product.name + ' 구매 상담'}
        >
          구매 상담
        </a>
      </div>
    </article>
  );
}

export default function ShopCatalog() {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const visible = useMemo(
    () => SAMPLE_PRODUCTS.filter((product) => productMatches(product, category, query)),
    [category, query],
  );

  return (
    <div className="shop-page">
      <div className="soft preview-title">
        <div className="wrap">
          <p className="crumbs"><a href="/">홈</a><span aria-hidden="true">›</span><span>쇼핑</span></p>
          <div className="title-line">
            <h1>쇼핑</h1>
            <span className="example-mark">예시</span>
          </div>
          <p className="page-note">아래 상품은 화면 확인용 예시입니다. 상품 결제 준비 중이며, 구매는 전화로 문의해 주세요.</p>
        </div>
      </div>
      <div className="wrap catalog">
        <div className="toolbar">
          <div className="filters" role="group" aria-label="상품 분류">
            {CATEGORIES.map((item) => (
              <button
                key={item.id}
                className="filter-button"
                type="button"
                aria-pressed={category === item.id}
                onClick={() => setCategory(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <form
            className="search-box"
            role="search"
            onSubmit={(event) => event.preventDefault()}
          >
            <input
              type="search"
              name="q"
              aria-label="상품 검색"
              placeholder="상품명 또는 사양 검색"
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button className="btn secondary" type="submit">검색</button>
          </form>
        </div>
        {SECTIONS.map((section) => {
          const products = visible.filter(section.pick);
          if (!products.length) return null;
          return (
            <section key={section.id} className="product-section" aria-labelledby={section.id}>
              <h2 id={section.id}>{section.title}</h2>
              <div className="preview-grid">
                {products.map((product) => (
                  <ProductCard key={section.id + '-' + product.key} product={product} />
                ))}
              </div>
            </section>
          );
        })}
        {visible.length ? null : (
          <div className="empty-state" aria-live="polite">
            <strong>조건에 맞는 상품이 없습니다.</strong>
            <p>분류나 검색어를 바꾸거나 구매 상담을 이용해 주세요.</p>
            <a className="btn" href="tel:01047882336">구매 상담</a>
          </div>
        )}
      </div>
      <div className="policy">
        <dl className="wrap policy-list" aria-label="구매 안내">
          <div><dt>배송비</dt><dd>추후 안내</dd></div>
          <div><dt>교환·반품</dt><dd>추후 안내</dd></div>
          <div><dt>보증 기간</dt><dd>추후 안내</dd></div>
        </dl>
      </div>
    </div>
  );
}
