'use client';

import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, productMatches } from '../../../shop/_grid/products';
import { savedStatusMatches, savedStockMatches, toStaffListProduct } from './saved-product';
import styles from './list.module.css';

const STOCK_FILTERS = [
  { id: 'all', label: '전체' },
  { id: 'available', label: '재고 있음' },
  { id: 'sold-out', label: '품절' },
  { id: 'inquiry', label: '재고 문의' },
];

const STATUS_FILTERS = [
  { id: 'all', label: '전체' },
  { id: 'draft', label: '임시저장' },
  { id: 'on_sale', label: '판매 중' },
  { id: 'stopped', label: '판매 중지' },
];

function listMessage(status) {
  if (status === 401) return '로그인이 필요합니다.';
  if (status === 403) return '직원만 볼 수 있습니다.';
  if (status === 503) return '판매관리 연결 설정이 필요합니다.';
  return '상품 목록을 불러오지 못했습니다.';
}

export default function ProductList() {
  const [category, setCategory] = useState('all');
  const [stock, setStock] = useState('all');
  const [saleStatus, setSaleStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [actingId, setActingId] = useState('');
  const [copyingId, setCopyingId] = useState('');
  const [actionError, setActionError] = useState('');

  async function loadProducts() {
    const response = await fetch('/api/staff/products', { cache: 'no-store' });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body?.ok || !Array.isArray(body.products)) {
      setProducts([]);
      setLoadError(listMessage(response.status));
      setLoadState('error');
      return false;
    }
    setProducts(body.products.map(toStaffListProduct));
    setLoadError('');
    setLoadState('ready');
    return true;
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch('/api/staff/products', { cache: 'no-store' });
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok || !body?.ok || !Array.isArray(body.products)) {
          setProducts([]);
          setLoadError(listMessage(response.status));
          setLoadState('error');
          return;
        }
        setProducts(body.products.map(toStaffListProduct));
        setLoadError('');
        setLoadState('ready');
      } catch {
        if (cancelled) return;
        setProducts([]);
        setLoadError('상품 목록을 불러오지 못했습니다.');
        setLoadState('error');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function changeSale(id, action) {
    setActingId(id);
    setActionError('');
    const starting = action === 'start';
    try {
      const response = await fetch(
        `/api/staff/products/${encodeURIComponent(id)}/${starting ? 'sale-start' : 'sale-stop'}`,
        { method: 'POST' },
      );
      const body = await response.json().catch(() => ({}));
      const expected = starting ? 'on_sale' : 'stopped';
      if (!response.ok || !body?.ok || body.product?.status !== expected) {
        setActionError(
          body?.message ||
            (response.status === 403
              ? starting
                ? '직원만 판매를 시작할 수 있습니다.'
                : '직원만 판매를 중지할 수 있습니다.'
              : starting
                ? '판매를 다시 시작하지 못했습니다.'
                : '판매를 중지하지 못했습니다.'),
        );
        return;
      }
      await loadProducts();
    } catch {
      setActionError(starting ? '판매를 다시 시작하지 못했습니다.' : '판매를 중지하지 못했습니다.');
    } finally {
      setActingId('');
    }
  }

  async function copyProduct(id) {
    setCopyingId(id);
    setActionError('');
    try {
      const response = await fetch(`/api/staff/products/${encodeURIComponent(id)}/copy`, {
        method: 'POST',
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body?.ok || !body.product?.id || body.product.status !== 'draft') {
        setActionError(body?.message || (response.status === 403 ? '직원만 상품을 복사할 수 있습니다.' : '상품을 복사하지 못했습니다.'));
        return;
      }
      window.location.assign(`/staff/products/new?id=${encodeURIComponent(body.product.id)}`);
    } catch {
      setActionError('상품을 복사하지 못했습니다.');
    } finally {
      setCopyingId('');
    }
  }

  const visible = useMemo(
    () =>
      products.filter(
        (product) =>
          productMatches(product, category, query) &&
          savedStockMatches(product, stock) &&
          savedStatusMatches(product, saleStatus),
      ),
    [category, products, query, saleStatus, stock],
  );

  return (
    <div className={styles.list}>
      <p className={styles.note}>
        저장된 상품을 표시합니다. 임시저장 초안은 계속 작성할 수 있고, 판매 중이거나 판매 중지된 상품은 수정할 수
        있습니다. 판매 중인 상품은 중지할 수 있고, 판매 중지된 상품은 다시 판매할 수 있습니다. 복사는 재고를 비운 새 초안을 만듭니다. 고객용 예시 상세로
        연결하지 않습니다.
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
        <div className={styles.filters} role="group" aria-label="판매 상태">
          {STATUS_FILTERS.map((item) => (
            <button
              key={item.id}
              className={styles.filter}
              type="button"
              aria-pressed={saleStatus === item.id}
              onClick={() => setSaleStatus(item.id)}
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
      {loadState === 'loading' ? (
        <p className={styles.empty} aria-live="polite">
          상품 목록을 불러오는 중입니다.
        </p>
      ) : null}
      {loadState === 'error' ? (
        <p className={styles.empty} aria-live="polite">
          {loadError}
        </p>
      ) : null}
      {actionError ? (
        <p className={styles.empty} aria-live="polite">
          {actionError}
        </p>
      ) : null}
      {loadState === 'ready' && visible.length ? (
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
                    <span className={styles.example}>{product.statusLabel}</span>
                  </td>
                  <td data-label="분류">{product.categoryLabel}</td>
                  <td className={styles.num} data-label="가격">
                    <span className={product.priceMissing ? styles.missing : undefined}>
                      {product.priceLabel}
                    </span>
                  </td>
                  <td data-label="재고">
                    <span
                      className={
                        product.soldOut
                          ? styles.soldOut
                          : product.stockMissing
                            ? styles.missing
                            : styles.stock
                      }
                    >
                      {product.stockLabel}
                    </span>
                  </td>
                  <td data-label="상세">
                    {product.id ? (
                      <div className={styles.actions}>
                        {product.status === 'draft' ? (
                          <a className={styles.detail} href={`/staff/products/new?id=${product.id}`}>
                            계속 작성
                          </a>
                        ) : null}
                        {product.status === 'on_sale' || product.status === 'stopped' ? (
                          <a className={styles.detail} href={`/staff/products/new?id=${product.id}`}>
                            수정
                          </a>
                        ) : null}
                        {product.status === 'on_sale' ? (
                          <button
                            type="button"
                            className={styles.stop}
                            disabled={actingId === product.id || copyingId === product.id}
                            onClick={() => changeSale(product.id, 'stop')}
                          >
                            판매 중지
                          </button>
                        ) : null}
                        {product.status === 'stopped' ? (
                          <button
                            type="button"
                            className={styles.stop}
                            disabled={actingId === product.id || copyingId === product.id}
                            onClick={() => changeSale(product.id, 'start')}
                          >
                            다시 판매
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className={styles.copy}
                          disabled={copyingId === product.id || actingId === product.id}
                          onClick={() => copyProduct(product.id)}
                        >
                          복사
                        </button>
                      </div>
                    ) : (
                      '연결 없음'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {loadState === 'ready' && !products.length ? (
        <p className={styles.empty} aria-live="polite">
          저장된 상품이 없습니다.
        </p>
      ) : null}
      {loadState === 'ready' && products.length > 0 && !visible.length ? (
        <p className={styles.empty} aria-live="polite">
          조건에 맞는 상품이 없습니다.
        </p>
      ) : null}
    </div>
  );
}
