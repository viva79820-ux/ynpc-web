'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import styles from './page.module.css';

const NOTICE_LABELS = [
  '품명 및 모델명',
  'KC 인증 정보',
  '정격전압·소비전력',
  '동일 모델 출시 시기',
  '제조자',
  '제조국',
  '크기·무게',
  '주요 사양',
  '품질보증기준',
  'A/S 책임자와 전화번호',
];

const SECTIONS = [
  ['r1', '기본 정보'],
  ['r2', '판매가와 재고'],
  ['r3', '옵션'],
  ['r4', '상품 사진'],
  ['r5', '상세페이지'],
  ['r6', '상품 주요정보'],
  ['r7', '상품정보제공고시'],
  ['r8', '배송·반품·교환'],
  ['r9', 'A/S와 특이사항'],
];

function digits(value) {
  return String(value || '').replace(/\D/g, '');
}

function formatNumber(value) {
  const d = digits(value);
  return d ? Number(d).toLocaleString('ko-KR') : '';
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const PREVIEW_CSP =
  "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src 'none'; frame-src 'none'; child-src 'none'; object-src 'none'; media-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'";

function previewDoc(mode, writeText, htmlText) {
  const body =
    mode === 'html'
      ? htmlText
      : `<pre style="white-space:pre-wrap;font:16px/1.7 sans-serif;margin:0">${escapeHtml(writeText)}</pre>`;
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}"><body style="font:16px/1.7 sans-serif;padding:16px;margin:0">${body}</body>`;
}

function emptyOption() {
  return { name: '', extra: '0', stock: '0' };
}

export default function ProductForm() {
  const photosRef = useRef({ main: null, extra: [] });
  const [menuOpen, setMenuOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [useOptions, setUseOptions] = useState(false);
  const [options, setOptions] = useState([emptyOption()]);
  const [mainPhoto, setMainPhoto] = useState(null);
  const [extraPhotos, setExtraPhotos] = useState([]);
  const [detailMode, setDetailMode] = useState('write');
  const [writeText, setWriteText] = useState('');
  const [htmlText, setHtmlText] = useState('');
  const [condition, setCondition] = useState('new');
  const [model, setModel] = useState('');
  const [brand, setBrand] = useState('영남컴퓨터');
  const [maker, setMaker] = useState('');
  const [origin, setOrigin] = useState('');
  const [kc, setKc] = useState('');
  const [kcOrg, setKcOrg] = useState('');
  const [kcNo, setKcNo] = useState('');
  const [energy, setEnergy] = useState('');
  const [energyGrade, setEnergyGrade] = useState('');
  const [notice, setNotice] = useState(() =>
    NOTICE_LABELS.map((_, i) => (i === 9 ? '010-4788-2336' : '')),
  );
  const [shipFee, setShipFee] = useState('');
  const [shipAmount, setShipAmount] = useState('3,000');
  const [islandFee, setIslandFee] = useState('');
  const [shipPeriod, setShipPeriod] = useState('');
  const [shipMethod, setShipMethod] = useState('직접배송');
  const [returnFee, setReturnFee] = useState('3,000');
  const [exchangeFee, setExchangeFee] = useState('6,000');
  const [asPhone, setAsPhone] = useState('010-4788-2336');
  const [asGuide, setAsGuide] = useState('A/S 필요 시 전화 문의 주시기 바랍니다.');
  const [special, setSpecial] = useState('');
  const [message, setMessage] = useState('필수 항목을 채우면 판매를 시작할 수 있습니다.');
  const [messageError, setMessageError] = useState(false);

  const optionStock = options.reduce((sum, row) => sum + (Number(digits(row.stock)) || 0), 0);
  const shownStock = useOptions ? String(optionStock) : stock;

  const checks = useMemo(() => {
    const detailOk = writeText.trim() || htmlText.trim();
    const optionOk =
      !useOptions || (options.length > 0 && options.every((row) => row.name.trim() && digits(row.stock) !== ''));
    return {
      r1: Boolean(category && name.trim()),
      r2: Boolean(digits(price) && digits(shownStock) !== ''),
      r3: optionOk,
      r4: Boolean(mainPhoto),
      r5: Boolean(detailOk),
      r6: Boolean(
        condition &&
          (kc === 'nontarget' || kc === 'exempt' || (kc === 'target' && kcNo.trim())) &&
          (energy === 'no' || (energy === 'yes' && energyGrade.trim())),
      ),
      r7: notice.every((value) => value.trim()),
      r8: Boolean(shipFee && shipMethod && (shipFee === 'free' || digits(shipAmount))),
      r9: Boolean(asPhone.trim() && asGuide.trim()),
    };
  }, [
    category,
    name,
    price,
    shownStock,
    useOptions,
    options,
    mainPhoto,
    writeText,
    htmlText,
    condition,
    kc,
    kcNo,
    energy,
    energyGrade,
    notice,
    shipFee,
    shipMethod,
    shipAmount,
    asPhone,
    asGuide,
  ]);

  const missing = SECTIONS.filter(([id]) => !checks[id]);

  photosRef.current = { main: mainPhoto, extra: extraPhotos };
  const missingKey = missing.map(([id]) => id).join(',');

  useEffect(() => {
    return () => {
      const { main, extra } = photosRef.current;
      if (main?.url) URL.revokeObjectURL(main.url);
      extra.forEach((photo) => URL.revokeObjectURL(photo.url));
    };
  }, []);

  useEffect(() => {
    setMessageError(false);
  }, [missingKey]);

  function readImage(file) {
    if (!file || !file.type.startsWith('image/')) return null;
    return { name: file.name, url: URL.createObjectURL(file) };
  }

  function onMainFile(event) {
    const photo = readImage(event.target.files?.[0]);
    event.target.value = '';
    if (!photo) return;
    setMainPhoto((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return photo;
    });
  }

  function onExtraFiles(event) {
    const files = [...(event.target.files || [])].map(readImage).filter(Boolean);
    event.target.value = '';
    if (files.length) setExtraPhotos((prev) => [...prev, ...files]);
  }

  function removeExtra(index) {
    setExtraPhotos((prev) => {
      const next = prev.filter((_, i) => i !== index);
      URL.revokeObjectURL(prev[index].url);
      return next;
    });
  }

  function showPreparing(kind) {
    if (missing.length) {
      setMessageError(true);
      setMessage('아직 채우지 않은 곳: ' + missing.map(([, label]) => label).join(', '));
      document.getElementById(missing[0][0])?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    setMessageError(false);
    setMessage(kind + '은 준비 중입니다. 이 화면에서는 저장하지 않습니다.');
  }

  return (
    <div className={styles.page}>
      <div className={styles.app}>
        <aside className={`${styles.sb} ${menuOpen ? styles.sbOpen : ''}`} id="staff-menu">
          <span className={styles.brand}>영남컴퓨터</span>
          <p className={styles.brandSub}>판매관리 · 초안</p>
          <nav aria-label="판매관리 메뉴">
            <h2>상품</h2>
            <span className={styles.navItem}>상품 목록</span>
            <span className={styles.navCurrent} aria-current="page">
              상품 등록
            </span>
            <h2>판매</h2>
            <span className={styles.navItem}>주문·배송</span>
            <span className={styles.navItem}>취소·반품·교환</span>
            <h2>설정</h2>
            <span className={styles.navItem}>판매 기준</span>
          </nav>
        </aside>
        <div>
          <div className={styles.tb}>
            <button
              type="button"
              className={styles.menuBtn}
              aria-label="메뉴 열기"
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
              <h1>상품 등록</h1>
              <span className={styles.badge}>초안</span>
            </div>
            <p className={styles.note}>
              로컬 화면 초안입니다. 실제 저장, 사진 올리기, 판매 시작은 준비 중입니다. 고시 항목은 시안 기준이며
              공정거래위원회 고시 확인 전입니다.
            </p>
            <form
              className={styles.reg}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                showPreparing('판매 시작');
              }}
            >
              <div>
                <section className={`${styles.card} ${styles.section}`} id="r1">
                  <h2>기본 정보</h2>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="ct">
                      분류<i className={styles.req}>*</i>
                    </label>
                    <select
                      id="ct"
                      className={styles.narrow}
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                    >
                      <option value="">선택해 주세요</option>
                      <option>조립PC</option>
                      <option>중고PC</option>
                      <option>주변기기</option>
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="nm">
                      상품명<i className={styles.req}>*</i>
                    </label>
                    <div className={styles.count}>
                      <input
                        id="nm"
                        maxLength={100}
                        placeholder="고객에게 보이는 상품 이름"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                      />
                      <span>{name.length} / 100</span>
                    </div>
                  </div>
                </section>

                <section className={`${styles.card} ${styles.section}`} id="r2">
                  <h2>판매가와 재고</h2>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="pr">
                      판매가<i className={styles.req}>*</i>
                    </label>
                    <div className={styles.unit}>
                      <input
                        id="pr"
                        inputMode="numeric"
                        placeholder="숫자만 입력"
                        value={price}
                        onChange={(event) => setPrice(formatNumber(event.target.value))}
                      />
                      원
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="sq">
                      재고 수량<i className={styles.req}>*</i>
                    </label>
                    <div>
                      <div className={styles.unit}>
                        <input
                          id="sq"
                          inputMode="numeric"
                          placeholder="숫자만 입력"
                          value={shownStock}
                          readOnly={useOptions}
                          onChange={(event) => setStock(formatNumber(event.target.value))}
                        />
                        개
                      </div>
                      <p className={styles.hint}>
                        {useOptions
                          ? '옵션별 재고를 더해 자동으로 계산합니다.'
                          : '재고가 0개가 되면 자동으로 품절로 표시됩니다.'}
                      </p>
                    </div>
                  </div>
                </section>

                <section className={`${styles.card} ${styles.section}`} id="r3">
                  <h2>옵션</h2>
                  <div className={styles.field}>
                    <span className={styles.label}>옵션 사용</span>
                    <div>
                      <div className={styles.seg}>
                        <button type="button" aria-pressed={useOptions} onClick={() => setUseOptions(true)}>
                          사용
                        </button>
                        <button type="button" aria-pressed={!useOptions} onClick={() => setUseOptions(false)}>
                          사용 안 함
                        </button>
                      </div>
                      {useOptions ? (
                        <div>
                          <div className={styles.optTable}>
                            <table>
                              <thead>
                                <tr>
                                  <th>옵션 이름</th>
                                  <th>추가 금액</th>
                                  <th>재고</th>
                                  <th></th>
                                </tr>
                              </thead>
                              <tbody>
                                {options.map((row, index) => (
                                  <tr key={index}>
                                    <td>
                                      <input
                                        aria-label="옵션 이름"
                                        placeholder="예: 윈도우 11 설치"
                                        value={row.name}
                                        onChange={(event) =>
                                          setOptions((prev) =>
                                            prev.map((item, i) =>
                                              i === index ? { ...item, name: event.target.value } : item,
                                            ),
                                          )
                                        }
                                      />
                                    </td>
                                    <td>
                                      <input
                                        inputMode="numeric"
                                        aria-label="추가 금액"
                                        value={row.extra}
                                        onChange={(event) =>
                                          setOptions((prev) =>
                                            prev.map((item, i) =>
                                              i === index ? { ...item, extra: formatNumber(event.target.value) } : item,
                                            ),
                                          )
                                        }
                                      />
                                    </td>
                                    <td>
                                      <input
                                        inputMode="numeric"
                                        aria-label="옵션 재고"
                                        value={row.stock}
                                        onChange={(event) =>
                                          setOptions((prev) =>
                                            prev.map((item, i) =>
                                              i === index ? { ...item, stock: formatNumber(event.target.value) } : item,
                                            ),
                                          )
                                        }
                                      />
                                    </td>
                                    <td>
                                      <button
                                        type="button"
                                        className={styles.remove}
                                        onClick={() =>
                                          setOptions((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev))
                                        }
                                      >
                                        삭제
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <button
                            type="button"
                            className={`${styles.btnLine} ${styles.btnSmall}`}
                            onClick={() => setOptions((prev) => [...prev, emptyOption()])}
                          >
                            옵션 추가
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </section>

                <section className={`${styles.card} ${styles.section}`} id="r4">
                  <h2>상품 사진</h2>
                  <div className={styles.field}>
                    <span className={styles.label}>
                      대표 이미지<i className={styles.req}>*</i>
                    </span>
                    <div>
                      <label className={`${styles.up} ${mainPhoto ? styles.upOn : ''}`}>
                        {mainPhoto ? (
                          <img alt="선택한 대표 이미지 미리보기" src={mainPhoto.url} />
                        ) : (
                          <>
                            +
                            <br />
                            사진 선택
                          </>
                        )}
                        <input type="file" accept="image/*" aria-label="대표 이미지 선택" onChange={onMainFile} />
                      </label>
                      {mainPhoto ? (
                        <button
                          type="button"
                          className={styles.remove}
                          onClick={() => {
                            URL.revokeObjectURL(mainPhoto.url);
                            setMainPhoto(null);
                          }}
                        >
                          대표 이미지 지우기
                        </button>
                      ) : null}
                      <p className={styles.hint}>정사각형 사진을 권장합니다. 목록과 상세 화면 맨 앞에 나옵니다.</p>
                    </div>
                  </div>
                  <div className={styles.field}>
                    <span className={styles.label}>추가 이미지</span>
                    <div className={styles.uploads}>
                      {extraPhotos.map((photo, index) => (
                        <div key={photo.url}>
                          <div className={`${styles.up} ${styles.upOn}`}>
                            <img alt={`추가 이미지 ${index + 1} 미리보기`} src={photo.url} />
                          </div>
                          <button type="button" className={styles.remove} onClick={() => removeExtra(index)}>
                            삭제
                          </button>
                        </div>
                      ))}
                      <label className={styles.up}>
                        +
                        <br />
                        사진 추가
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          aria-label="추가 이미지 선택"
                          onChange={onExtraFiles}
                        />
                      </label>
                    </div>
                  </div>
                </section>

                <section className={`${styles.card} ${styles.section}`} id="r5">
                  <h2>상세페이지</h2>
                  <div className={styles.field} style={{ display: 'block' }}>
                    <div className={styles.editor}>
                      <div className={styles.tabs}>
                        <button type="button" aria-pressed={detailMode === 'write'} onClick={() => setDetailMode('write')}>
                          직접 작성
                        </button>
                        <button type="button" aria-pressed={detailMode === 'html'} onClick={() => setDetailMode('html')}>
                          HTML 작성
                        </button>
                        <button
                          type="button"
                          aria-pressed={detailMode === 'preview'}
                          onClick={() => setDetailMode('preview')}
                        >
                          미리보기
                        </button>
                      </div>
                      {detailMode === 'write' ? (
                        <textarea
                          aria-label="상세페이지 내용"
                          rows={10}
                          value={writeText}
                          onChange={(event) => setWriteText(event.target.value)}
                        />
                      ) : null}
                      {detailMode === 'html' ? (
                        <textarea
                          aria-label="상세페이지 HTML"
                          spellCheck={false}
                          rows={10}
                          value={htmlText}
                          onChange={(event) => setHtmlText(event.target.value)}
                        />
                      ) : null}
                      {detailMode === 'preview' ? (
                        <iframe
                          className={styles.preview}
                          sandbox=""
                          title="상세페이지 미리보기"
                          srcDoc={previewDoc(htmlText.trim() ? 'html' : 'write', writeText, htmlText)}
                        />
                      ) : null}
                    </div>
                    <p className={styles.hint}>
                      HTML은 글자로만 다루며, 미리보기는 스크립트를 실행하지 않는 창에서만 보여 줍니다.
                    </p>
                  </div>
                </section>

                <section className={`${styles.card} ${styles.section}`} id="r6">
                  <h2>상품 주요정보</h2>
                  <div className={styles.field}>
                    <span className={styles.label}>
                      상품 상태<i className={styles.req}>*</i>
                    </span>
                    <div className={styles.seg}>
                      <button type="button" aria-pressed={condition === 'new'} onClick={() => setCondition('new')}>
                        새 상품
                      </button>
                      <button type="button" aria-pressed={condition === 'used'} onClick={() => setCondition('used')}>
                        중고 상품
                      </button>
                    </div>
                  </div>
                  <div className={styles.field}>
                    <span className={styles.label}>제품 정보</span>
                    <div className={styles.grid2}>
                      <label>
                        모델명
                        <input value={model} onChange={(event) => setModel(event.target.value)} />
                      </label>
                      <label>
                        브랜드
                        <input value={brand} onChange={(event) => setBrand(event.target.value)} />
                      </label>
                      <label>
                        제조사
                        <input value={maker} onChange={(event) => setMaker(event.target.value)} />
                      </label>
                      <label>
                        원산지
                        <input value={origin} onChange={(event) => setOrigin(event.target.value)} />
                      </label>
                    </div>
                  </div>
                  <div className={styles.field}>
                    <span className={styles.label}>
                      KC 인증<i className={styles.req}>*</i>
                    </span>
                    <div>
                      <div className={styles.seg}>
                        <button type="button" aria-pressed={kc === ''} onClick={() => setKc('')}>
                          미확인
                        </button>
                        <button type="button" aria-pressed={kc === 'target'} onClick={() => setKc('target')}>
                          대상
                        </button>
                        <button type="button" aria-pressed={kc === 'nontarget'} onClick={() => setKc('nontarget')}>
                          비대상
                        </button>
                        <button type="button" aria-pressed={kc === 'exempt'} onClick={() => setKc('exempt')}>
                          면제
                        </button>
                      </div>
                      {kc === 'target' ? (
                        <div className={styles.grid2} style={{ marginTop: 11 }}>
                          <label>
                            인증 기관
                            <input value={kcOrg} onChange={(event) => setKcOrg(event.target.value)} />
                          </label>
                          <label>
                            인증 번호
                            <input
                              id="kn"
                              placeholder="인증서에 적힌 번호를 그대로 입력"
                              value={kcNo}
                              onChange={(event) => setKcNo(event.target.value)}
                            />
                          </label>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className={styles.field}>
                    <span className={styles.label}>
                      에너지소비효율등급<i className={styles.req}>*</i>
                    </span>
                    <div>
                      <div className={styles.seg}>
                        <button type="button" aria-pressed={energy === ''} onClick={() => setEnergy('')}>
                          미확인
                        </button>
                        <button type="button" aria-pressed={energy === 'yes'} onClick={() => setEnergy('yes')}>
                          적용 대상
                        </button>
                        <button type="button" aria-pressed={energy === 'no'} onClick={() => setEnergy('no')}>
                          적용 대상 아님
                        </button>
                      </div>
                      {energy === 'yes' ? (
                        <label className={styles.grade}>
                          등급
                          <input
                            id="eg"
                            placeholder="확인한 등급을 그대로 입력"
                            value={energyGrade}
                            onChange={(event) => setEnergyGrade(event.target.value)}
                          />
                        </label>
                      ) : null}
                    </div>
                  </div>
                </section>

                <section className={`${styles.card} ${styles.section}`} id="r7">
                  <h2>상품정보제공고시</h2>
                  <div className={styles.field}>
                    <span className={styles.label}>
                      고시 항목<i className={styles.req}>*</i>
                    </span>
                    <div>
                      <div className={styles.grid2}>
                        {NOTICE_LABELS.map((label, index) => (
                          <label key={label}>
                            {label}
                            <input
                              value={notice[index]}
                              onChange={(event) =>
                                setNotice((prev) => prev.map((value, i) => (i === index ? event.target.value : value)))
                              }
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>

                <section className={`${styles.card} ${styles.section}`} id="r8">
                  <h2>배송·반품·교환</h2>
                  <div className={styles.field}>
                    <span className={styles.label}>
                      배송비<i className={styles.req}>*</i>
                    </span>
                    <div>
                      <div className={styles.seg}>
                        <button type="button" aria-pressed={shipFee === 'free'} onClick={() => setShipFee('free')}>
                          무료배송
                        </button>
                        <button type="button" aria-pressed={shipFee === 'paid'} onClick={() => setShipFee('paid')}>
                          유료배송
                        </button>
                      </div>
                      {shipFee === 'paid' ? (
                        <div className={styles.unit} style={{ marginTop: 10 }}>
                          <input
                            value={shipAmount}
                            inputMode="numeric"
                            aria-label="배송비"
                            onChange={(event) => setShipAmount(formatNumber(event.target.value))}
                          />
                          원
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {shipFee === 'paid' ? (
                    <div className={styles.field}>
                      <label className={styles.label} htmlFor="island-fee">
                        제주·도서산간 추가 배송비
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
                        <p className={styles.hint}>
                          {islandFee === ''
                            ? '아직 입력하지 않았습니다. 추가하지 않으면 0을 입력합니다.'
                            : digits(islandFee) === '0'
                              ? '추가 배송비 없음으로 입력했습니다.'
                              : `제주·도서산간에 ${islandFee}원을 더합니다.`}
                        </p>
                      </div>
                    </div>
                  ) : null}
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="dm">
                      배송 방법<i className={styles.req}>*</i>
                    </label>
                    <select
                      id="dm"
                      className={styles.narrow}
                      value={shipMethod}
                      onChange={(event) => setShipMethod(event.target.value)}
                    >
                      <option>직접배송</option>
                      <option>택배</option>
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="ship-period">
                      예상 배송기간
                    </label>
                    <div>
                      <input
                        id="ship-period"
                        placeholder="예: 결제 후 3영업일 이내 발송"
                        value={shipPeriod}
                        onChange={(event) => setShipPeriod(event.target.value)}
                      />
                      <p className={styles.hint}>조립·점검에 시간이 더 필요하면 예상 기간을 적습니다.</p>
                    </div>
                  </div>
                  <div className={styles.field}>
                    <span className={styles.label}>반품·교환</span>
                    <div>
                      <div className={styles.grid2}>
                        <label>
                          반품 배송비 (원)
                          <input
                            inputMode="numeric"
                            value={returnFee}
                            onChange={(event) => setReturnFee(formatNumber(event.target.value))}
                          />
                        </label>
                        <label>
                          교환 배송비 (원)
                          <input
                            inputMode="numeric"
                            value={exchangeFee}
                            onChange={(event) => setExchangeFee(formatNumber(event.target.value))}
                          />
                        </label>
                      </div>
                      <p className={styles.hint}>이 상품에만 적용됩니다. 기본값은 판매 기준에서 바꿀 예정입니다.</p>
                    </div>
                  </div>
                </section>

                <section className={`${styles.card} ${styles.section}`} id="r9">
                  <h2>A/S와 특이사항</h2>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="ap">
                      A/S 전화번호<i className={styles.req}>*</i>
                    </label>
                    <input
                      id="ap"
                      className={styles.narrow}
                      value={asPhone}
                      onChange={(event) => setAsPhone(event.target.value)}
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="am">
                      A/S 안내<i className={styles.req}>*</i>
                    </label>
                    <textarea id="am" rows={2} value={asGuide} onChange={(event) => setAsGuide(event.target.value)} />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="sp">
                      특이사항
                    </label>
                    <textarea
                      id="sp"
                      rows={2}
                      placeholder="고객이 구매 전에 알아야 할 내용"
                      value={special}
                      onChange={(event) => setSpecial(event.target.value)}
                    />
                  </div>
                </section>

                <div className={styles.saveBar}>
                  <span className={`${styles.saveMsg} ${messageError ? styles.saveErr : ''}`} id="sm">
                    {messageError
                    ? message
                    : missing.length
                      ? `필수 항목 ${missing.length}곳이 남았습니다.`
                      : message}
                  </span>
                  <button type="button" className={styles.btnLine} onClick={() => setDetailMode('preview')}>
                    미리보기
                  </button>
                  <button type="button" className={styles.btnLine} onClick={() => showPreparing('임시저장')}>
                    임시저장
                  </button>
                  <button className={styles.btn} type="submit">
                    판매 시작
                  </button>
                </div>
              </div>
              <aside className={`${styles.card} ${styles.side}`}>
                <p>작성 현황</p>
                <ul>
                  {SECTIONS.map(([id, label]) => (
                    <li key={id} className={checks[id] ? styles.ok : ''}>
                      <a href={`#${id}`}>
                        <span className={styles.dot}></span>
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </aside>
            </form>
          </main>
        </div>
      </div>
    </div>
  );
}
