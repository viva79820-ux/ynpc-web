'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './page.module.css';

function digits(value) {
  return String(value || '').replace(/\D/g, '');
}

function formatNumber(value) {
  const d = digits(value);
  return d ? Number(d).toLocaleString('ko-KR') : '';
}

function feeHint(value, emptyText, zeroText, filledText) {
  if (value === '') return emptyText;
  if (digits(value) === '0') return zeroText;
  return filledText(value);
}

export default function SalesSettingsForm() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuBtnRef = useRef(null);
  const menuCloseRef = useRef(null);
  const menuWasOpen = useRef(false);
  const [baseShipFee, setBaseShipFee] = useState('');
  const [shipMethod, setShipMethod] = useState('');
  const [shipPeriod, setShipPeriod] = useState('');
  const [islandFee, setIslandFee] = useState('');
  const [returnFee, setReturnFee] = useState('');
  const [exchangeFee, setExchangeFee] = useState('');
  const [asGuide, setAsGuide] = useState('');
  const [message, setMessage] = useState('입력한 값은 이 화면에서만 유지됩니다.');

  function showUnsaved() {
    setMessage('이 화면에서는 저장하지 않습니다. 입력한 값은 새로고침하면 사라집니다.');
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  function onSamePageMenu(event) {
    event.preventDefault();
    closeMenu();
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
          <span className={styles.brand}>영남컴퓨터</span>
          <p className={styles.brandSub}>판매관리 · 초안</p>
          <nav aria-label="판매관리 메뉴">
            <a className={styles.navItem} href="/staff">
              판매관리 홈
            </a>
            <h2>상품</h2>
            <a className={styles.navItem} href="/staff/products">
              상품 목록
            </a>
            <a className={styles.navItem} href="/staff/products/new">
              상품 등록
            </a>
            <h2>판매</h2>
            <button type="button" className={styles.navItem} onClick={closeMenu}>
              주문·배송
              <span className={styles.soon}>준비 중</span>
            </button>
            <button type="button" className={styles.navItem} onClick={closeMenu}>
              취소·반품·교환
              <span className={styles.soon}>준비 중</span>
            </button>
            <h2>홈페이지</h2>
            <a className={styles.navItem} href="/staff/cases">
              시공사례 관리
            </a>
            <h2>설정</h2>
            <a
              className={styles.navCurrent}
              href="/staff/sales-settings"
              aria-current="page"
              onClick={onSamePageMenu}
            >
              판매 기준
            </a>
          </nav>
        </aside>
        <div>
          <div className={styles.tb}>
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
            <a href="/shop">쇼핑몰 보기</a>
            <span className={styles.who}>
              직원 화면 <span className={styles.badge}>로그인 연결 전</span>
            </span>
          </div>
          <main className={styles.main}>
            <div className={styles.hd}>
              <h1>판매 기준</h1>
              <span className={styles.badge}>초안</span>
            </div>
            <p className={styles.note}>
              로컬 화면 초안입니다. 제안값과 미정값은 기본값으로 넣지 않았습니다. 비워 두면 미정입니다. 실제
              저장은 준비 중입니다.
            </p>
            <form
              className={styles.form}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                showUnsaved();
              }}
            >
              <section className={`${styles.card} ${styles.section}`}>
                <h2>배송</h2>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="base-ship-fee">
                    기본 배송비
                  </label>
                  <div>
                    <div className={styles.unit}>
                      <input
                        id="base-ship-fee"
                        value={baseShipFee}
                        inputMode="numeric"
                        placeholder="미입력"
                        onChange={(event) => setBaseShipFee(formatNumber(event.target.value))}
                      />
                      원
                    </div>
                    <p className={styles.hint} id="base-ship-fee-hint">
                      {feeHint(
                        baseShipFee,
                        '아직 입력하지 않았습니다. 무료로 두려면 0을 입력합니다.',
                        '기본 배송비 없음으로 입력했습니다.',
                        (value) => `기본 배송비 ${value}원으로 입력했습니다.`,
                      )}
                    </p>
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="ship-method">
                    배송 방법
                  </label>
                  <div>
                    <select
                      id="ship-method"
                      className={styles.narrow}
                      value={shipMethod}
                      onChange={(event) => setShipMethod(event.target.value)}
                    >
                      <option value="">미정</option>
                      <option value="직접배송">직접배송</option>
                      <option value="택배">택배</option>
                    </select>
                    <p className={styles.hint} id="ship-method-hint">
                      {shipMethod
                        ? `배송 방법 ${shipMethod}으로 입력했습니다. 택배사는 아직 정해지지 않았습니다.`
                        : '아직 고르지 않았습니다. 택배사 이름도 정해지지 않았습니다.'}
                    </p>
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="ship-period">
                    예상 배송기간
                  </label>
                  <div>
                    <input
                      id="ship-period"
                      placeholder="미입력"
                      value={shipPeriod}
                      onChange={(event) => setShipPeriod(event.target.value)}
                    />
                    <p className={styles.hint} id="ship-period-hint">
                      {shipPeriod.trim()
                        ? '예상 배송기간을 입력했습니다.'
                        : '아직 입력하지 않았습니다. 조립·점검에 시간이 더 필요한 상품은 상품마다 따로 적을 수 있습니다.'}
                    </p>
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="island-fee">
                    제주 및 도서산간 추가 배송비
                  </label>
                  <div>
                    <div className={styles.unit}>
                      <input
                        id="island-fee"
                        value={islandFee}
                        inputMode="numeric"
                        placeholder="미입력"
                        onChange={(event) => setIslandFee(formatNumber(event.target.value))}
                      />
                      원
                    </div>
                    <p className={styles.hint} id="island-fee-hint">
                      {feeHint(
                        islandFee,
                        '아직 입력하지 않았습니다. 추가하지 않으면 0을 입력합니다.',
                        '추가 배송비 없음으로 입력했습니다.',
                        (value) => `제주 및 도서산간에 ${value}원을 더하는 값으로 입력했습니다.`,
                      )}
                    </p>
                  </div>
                </div>
              </section>

              <section className={`${styles.card} ${styles.section}`}>
                <h2>반품 및 교환비</h2>
                <div className={styles.field}>
                  <span className={styles.label}>반품 및 교환비</span>
                  <div>
                    <div className={styles.grid2}>
                      <label>
                        반품비 (원)
                        <input
                          id="return-fee"
                          inputMode="numeric"
                          placeholder="미입력"
                          value={returnFee}
                          onChange={(event) => setReturnFee(formatNumber(event.target.value))}
                        />
                      </label>
                      <label>
                        교환비 (원)
                        <input
                          id="exchange-fee"
                          inputMode="numeric"
                          placeholder="미입력"
                          value={exchangeFee}
                          onChange={(event) => setExchangeFee(formatNumber(event.target.value))}
                        />
                      </label>
                    </div>
                    <p className={styles.hint} id="return-exchange-hint">
                      {returnFee === '' && exchangeFee === ''
                        ? '아직 입력하지 않았습니다. 비용이 없으면 0을 입력합니다.'
                        : `반품비 ${returnFee === '' ? '미정' : `${returnFee}원`}, 교환비 ${
                            exchangeFee === '' ? '미정' : `${exchangeFee}원`
                          }으로 입력했습니다.`}
                    </p>
                  </div>
                </div>
              </section>

              <section className={`${styles.card} ${styles.section}`}>
                <h2>A/S 안내</h2>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="as-guide">
                    A/S 안내
                  </label>
                  <div>
                    <textarea
                      id="as-guide"
                      rows={3}
                      placeholder="미입력"
                      value={asGuide}
                      onChange={(event) => setAsGuide(event.target.value)}
                    />
                    <p className={styles.hint} id="as-guide-hint">
                      {asGuide.trim() ? 'A/S 안내를 입력했습니다.' : '아직 입력하지 않았습니다.'}
                    </p>
                  </div>
                </div>
              </section>

              <div className={styles.saveBar}>
                <span className={styles.saveMsg} id="sm">
                  {message}
                </span>
                <button type="submit" className={styles.btn}>
                  저장
                </button>
              </div>
            </form>
          </main>
        </div>
      </div>
    </div>
  );
}
