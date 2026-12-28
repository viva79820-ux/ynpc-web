'use client';

import { useState } from 'react';
import styles from './page.module.css';

const NAV = [
  { href: '/staff', id: 'home', label: '홈' },
  {
    group: '상품',
    items: [
      { href: '/staff/products', id: 'products', label: '상품 목록', preparing: true },
      { href: '/staff/products/new', id: 'new', label: '상품 등록' },
    ],
  },
  {
    group: '홈페이지',
    items: [{ href: '/staff/cases', id: 'cases', label: '시공사례 관리' }],
  },
  {
    group: '설정',
    items: [{ href: '/staff/sales-settings', id: 'sales', label: '판매 기준', preparing: true }],
  },
  { href: '/shop', id: 'shop', label: '쇼핑' },
];

function NavLink({ item, current, onNavigate }) {
  const className = item.id === current ? styles.navCurrent : styles.navItem;
  return (
    <a
      href={item.href}
      className={className}
      aria-current={item.id === current ? 'page' : undefined}
      onClick={onNavigate}
    >
      {item.label}
      {item.preparing ? <span className={styles.soon}>준비 중</span> : null}
    </a>
  );
}

export default function StaffShell({ current, title, children }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={styles.page}>
      <div className={styles.app}>
        <aside className={`${styles.sb} ${menuOpen ? styles.sbOpen : ''}`} id="staff-menu">
          <a className={styles.brand} href="/staff">
            영남컴퓨터
          </a>
          <p className={styles.brandSub}>판매관리 · 초안</p>
          <nav aria-label="판매관리 메뉴">
            {NAV.map((entry) =>
              entry.group ? (
                <div key={entry.group}>
                  <h2>{entry.group}</h2>
                  {entry.items.map((item) => (
                    <NavLink
                      key={item.id}
                      item={item}
                      current={current}
                      onNavigate={() => setMenuOpen(false)}
                    />
                  ))}
                </div>
              ) : (
                <NavLink
                  key={entry.id}
                  item={entry}
                  current={current}
                  onNavigate={() => setMenuOpen(false)}
                />
              ),
            )}
          </nav>
        </aside>
        <div>
          <div className={styles.tb}>
            <button
              type="button"
              className={styles.menuBtn}
              aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'}
              aria-expanded={menuOpen}
              aria-controls="staff-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              ☰
            </button>
            <a href="/shop">쇼핑몰 보기</a>
            <span className={styles.who}>
              직원 화면 <span className={styles.badge}>로그인 연결 전</span>
            </span>
          </div>
          <main className={styles.main}>
            <div className={styles.hd}>
              <h1>{title}</h1>
              <span className={styles.badge}>초안</span>
            </div>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
