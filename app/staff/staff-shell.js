'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import StaffProfile from '../../components/staff-profile';
import styles from './page.module.css';

const NAV = [
  { href: '/staff', id: 'home', label: '홈' },
  {
    group: '상품',
    items: [
      { href: '/staff/products', id: 'products', label: '상품 목록' },
      { href: '/staff/products/new', id: 'new', label: '상품 등록' },
    ],
  },
  {
    group: '홈페이지',
    items: [{ href: '/staff/cases', id: 'cases', label: '시공사례 관리' }],
  },
  {
    group: '설정',
    items: [{ href: '/staff/sales-settings', id: 'sales', label: '판매 기준' }],
  },
  { href: '/shop', id: 'shop', label: '쇼핑' },
];

function NavLink({ item, current, onNavigate }) {
  const className = item.id === current ? styles.navCurrent : styles.navItem;
  return (
    <Link
      href={item.href}
      className={className}
      aria-current={item.id === current ? 'page' : undefined}
      onClick={onNavigate}
    >
      {item.label}
    </Link>
  );
}

export default function StaffShell({ current, title, badge, showProfile = true, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuBtnRef = useRef(null);
  const menuCloseRef = useRef(null);
  const menuWasOpen = useRef(false);

  function closeMenu() {
    setMenuOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) {
      if (menuWasOpen.current) menuBtnRef.current?.focus();
      menuWasOpen.current = false;
      return undefined;
    }
    menuWasOpen.current = true;
    menuCloseRef.current?.focus();
    function onKey(event) {
      if (event.key === 'Escape') closeMenu();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className={styles.page}>
      <div className={styles.app}>
        <aside className={`${styles.sb} ${menuOpen ? styles.sbOpen : ''}`} id="staff-menu">
          <button
            type="button"
            className={styles.menuClose}
            ref={menuCloseRef}
            aria-label="메뉴 닫기"
            onClick={closeMenu}
          >
            닫기
          </button>
          <Link className={styles.brand} href="/" onClick={closeMenu}>
            영남컴퓨터
          </Link>
          <p className={styles.brandSub}>판매관리</p>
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
                      onNavigate={closeMenu}
                    />
                  ))}
                </div>
              ) : (
                <NavLink
                  key={entry.id}
                  item={entry}
                  current={current}
                  onNavigate={closeMenu}
                />
              ),
            )}
          </nav>
        </aside>
        <div>
          <header className={styles.tb}>
            <button
              type="button"
              className={styles.menuBtn}
              ref={menuBtnRef}
              aria-label="메뉴 열기"
              aria-expanded={menuOpen}
              aria-controls="staff-menu"
              onClick={() => setMenuOpen(true)}
            >
              ☰
            </button>
            <Link href="/shop">쇼핑몰 보기</Link>
            {showProfile ? <StaffProfile className={styles.who} /> : null}
          </header>
          <main className={styles.main}>
            {title ? (
              <div className={styles.hd}>
                <h1>{title}</h1>
                {badge ? <span className={styles.badge}>{badge}</span> : null}
              </div>
            ) : null}
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
