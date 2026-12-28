'use client';

import { useMemo, useState } from 'react';
import { CATEGORIES, SAMPLE_PRODUCTS, productMatches } from '../../../shop/_grid/products';
import styles from './list.module.css';

const STOCK_FILTERS = [
  { id: 'all', label: '전체' },
  { id: 'available', label: '재고 있음' },
  { id: 'sold-out', label: '품절' },
  { id: 'inquiry', label: '재고 문의' },
];

function stockLabel(product) {
  return product.soldOut ? '품절' : product.stock;
}

function stockMatches(product, stock) {
  if (stock === 'all') return true;
  const label = stockLabel(product);
  if (stock === 'available') return label === '재고 있음';
  if (stock === 'sold-out') return label === '품절';
  return label === '재고 문의';
}

export default function ProductList() {
  const [category, setCategory] = useState('all');
  const [stock, setStock] = useState('all');
  const [query, setQuery] = useState('');

  const visible = useMemo(
    () =>
      SAMPLE_PRODUCTS.filter(
        (product) => productMatches(product, category, query) && stockMatches(product, stock),
      ),
    [category, query, stock],
  );

  return (
    <div className={styles.list}>
      <p className={styles.note}>
        아래 상품은 화면 확인용 예시입니다. 실제 저장과 직원 로그인은 연결하지 않았습니다.
      </p>
      <div className={styles.toolbar}>
        <a className={styles.register} href="/staff/products/new">
          상품 등록
        </a>
        <div className={styles.filters} role="group" aria-label="상품 분류">
          {CATEGORIES.map((item) => (
            <button
              key={item.id}
              className={styles.filter}
              type="button"
              aria-pressed={category === item.id}
              onClick={() => setCategory(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className={styles.filters} role="group" aria-label="재고 상태">
          {STOCK_FILTERS.map((item) => (
            <button
              key={item.id}
              className={styles.filter}
              type="button"
              aria-pressed={stock === item.id}
              onClick={() => setStock(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className={styles.search}>
          <span className={styles.srOnly}>상품 검색</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="상품명 또는 사양 검색"
            autoComplete="off"
          />
        </label>
      </div>
      {visible.length ? (
        <div className={styles.card}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>상품명</th>
                <th>분류</th>
                <th className={styles.num}>가격</th>
                <th>재고</th>
                <th>상세</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((product) => (
                <tr key={product.key}>
                  <td data-label="상품명">
                    <strong>{product.name}</strong>
                    <span className={styles.example}>예시</span>
                  </td>
                  <td data-label="분류">{product.categoryLabel}</td>
                  <td className={styles.num} data-label="가격">
                    {product.price}
                  </td>
                  <td data-label="재고">
                    <span className={product.soldOut ? styles.soldOut : styles.stock}>
                      {product.soldOut ? '품절' : product.stock}
                    </span>
                  </td>
                  <td data-label="상세">
                    <a className={styles.detail} href={product.href}>
                      예시 상세 보기
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.empty} aria-live="polite">
          조건에 맞는 예시 상품이 없습니다.
        </p>
      )}
    </div>
  );
}
