'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import styles from './detail.module.css';
import { formatWon, relatedSampleProducts, sampleTotal } from './sample';

const TEL = 'tel:01047882336';
const PHOTOS = [
  { id: 'front', label: '대표 사진' },
  { id: 'side', label: '측면 사진' },
  { id: 'back', label: '후면 사진' },
];

function ConsultLink({ className }) {
  return (
    <a className={className} href={TEL}>
      구매 상담
    </a>
  );
}

function emailConsultHref(contactMailto, product, option, qty, productTotal) {
  const detailUrl = `https://ynpc.kr/shop/${encodeURIComponent(product.id)}`;
  const optionLabel = option?.label ?? (product.options.length ? '미선택' : '없음');
  const body = [
    `상품명: ${product.name}`,
    `상세 링크: ${detailUrl}`,
    `옵션: ${optionLabel}`,
    `수량: ${qty}`,
    ...(productTotal == null ? [] : [`총 상품 금액(배송비 제외): ${formatWon(productTotal)}`]),
  ].join('\r\n');
  return `${contactMailto}?subject=${encodeURIComponent('상품 상담')}&body=${encodeURIComponent(body)}`;
}

function ProductPhoto({ src, alt, className, onFail }) {
  const [failed, setFailed] = useState(!src);
  const imgRef = useRef(null);

  function markFailed() {
    setFailed(true);
    if (onFail) onFail();
  }

  useEffect(() => {
    setFailed(!src);
  }, [src]);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) markFailed();
  }, [src]);

  if (!src || failed) return <div className={styles.ph}>상품 사진 없음</div>;
  return (
    <img
      ref={imgRef}
      className={className}
      src={src}
      alt={alt}
      onError={markFailed}
    />
  );
}

function optionStock(option) {
  return Number.isSafeInteger(option?.stock) ? option.stock : null;
}

function optionSoldOut(option) {
  return optionStock(option) === 0;
}

function optionChoiceLabel(option) {
  const stock = optionStock(option);
  if (stock == null) return option.label;
  if (stock === 0) return option.label + ' (품절)';
  return option.label + ' (재고 ' + stock + ')';
}

function QuantityStepper({ qty, stock, onQty }) {
  return (
    <div className={styles.step} role="group" aria-label="수량 선택">
      <button type="button" aria-label="수량 줄이기" onClick={() => onQty(-1)} disabled={qty <= 1}>
        −
      </button>
      <output aria-label="선택 수량">{qty}</output>
      <button
        type="button"
        aria-label="수량 늘리기"
        onClick={() => onQty(1)}
        disabled={stock != null && qty >= stock}
      >
        +
      </button>
    </div>
  );
}

function OptionBox({ product, optionId, qty, stock, showQuantity, onOption, onQty, selectId }) {
  if (!product.options.length) {
    if (showQuantity) {
      return (
        <div className={styles.opt}>
          <p className={styles.lab}>수량</p>
          <div className={styles.pickQty}>
            <QuantityStepper qty={qty} stock={stock} onQty={onQty} />
            <span>최대 {stock.toLocaleString('ko-KR')}개</span>
          </div>
        </div>
      );
    }
    return (
      <div className={styles.opt}>
        <p className={styles.lab}>옵션</p>
        <p className={styles.empty}>옵션 정보가 없습니다.</p>
      </div>
    );
  }

  const option = product.options.find((item) => item.id === optionId);
  const extra = option ? option.extra : 0;
  const line = sampleTotal(product.price, extra, qty, optionId);

  return (
    <div className={styles.opt}>
      <label className={styles.lab} htmlFor={selectId}>
        옵션 선택 <i>필수</i>
      </label>
      <select
        id={selectId}
        value={optionId}
        onChange={(event) => onOption(event.target.value)}
        disabled={product.soldOut}
      >
        <option value="">옵션을 선택해 주세요</option>
        {product.options.map((item) => (
          <option key={item.id} value={item.id} disabled={optionSoldOut(item)}>
            {optionChoiceLabel(item)}
          </option>
        ))}
      </select>
      {option ? (
        <div className={styles.pick}>
          <div className={styles.pickTop}>
            <span>{optionChoiceLabel(option)}</span>
            <button type="button" onClick={() => onOption('')}>
              삭제
            </button>
          </div>
          <div className={styles.pickQty}>
            <QuantityStepper qty={qty} stock={stock} onQty={onQty} />
            <b>{formatWon(line)}</b>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function ShopDetail({ product, contactMailto, photoSrc, photoSrcs, relatedPhotoSrc, relatedProducts }) {
  const gallery = Array.isArray(photoSrcs);
  const [photo, setPhoto] = useState('front');
  const [photoIndex, setPhotoIndex] = useState(0);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [optionId, setOptionId] = useState('');
  const [qty, setQty] = useState(1);
  const [open, setOpen] = useState(false);
  const gallerySrc = gallery ? photoSrcs[photoIndex] || photoSrcs[0] || null : null;
  const hasPhoto = gallery
    ? Boolean(gallerySrc)
    : Boolean(product.hasPhoto && photoSrc && !photoFailed);
  const showThumbs = gallery
    ? photoSrcs.length > 1
    : hasPhoto && product.photoThumbs !== false;
  const hasOptions = product.options.length > 0;
  const hasSpecs = product.specs.length > 0;
  const related = relatedProducts || relatedSampleProducts(product.id);

  const option = product.options.find((item) => item.id === optionId);
  const stock = hasOptions ? optionStock(option) : product.totalStock;
  const showQuantity = !hasOptions && !product.soldOut && stock > 0;
  const needOption = hasOptions && !optionId && !product.soldOut;
  const total = useMemo(() => {
    if (showQuantity) return BigInt(product.price) * BigInt(qty);
    if (!hasOptions) return product.price;
    return sampleTotal(product.price, option ? option.extra : 0, qty, optionId);
  }, [showQuantity, hasOptions, product.price, option, qty, optionId]);
  const totalText = product.soldOut ? '품절' : needOption ? '옵션을 선택해 주세요' : formatWon(total);
  const emailHref = !product.soldOut && contactMailto
    ? emailConsultHref(contactMailto, product, option, qty, showQuantity ? total : null)
    : null;

  function changeOption(next) {
    const nextOption = product.options.find((item) => item.id === next);
    if (next && optionSoldOut(nextOption)) return;
    setOptionId(next);
    setQty(1);
  }

  function changeQty(delta) {
    setQty((current) => {
      const next = current + delta;
      return Math.max(1, stock == null ? next : Math.min(next, stock));
    });
  }

  return (
    <>
      <main className={styles.page}>
        <p className={styles.crumb}>
          <a href="/">홈</a> › <a href="/shop">쇼핑</a> › {product.category}
        </p>
        <div className={styles.top}>
          <div>
            <div className={styles.mainPic}>
              {gallery ? (
                hasPhoto ? (
                  <ProductPhoto src={gallerySrc} alt={product.photoAlt} />
                ) : (
                  <div className={styles.ph}>상품 사진 없음</div>
                )
              ) : hasPhoto && photo === 'front' ? (
                <ProductPhoto src={photoSrc} alt={product.photoAlt} onFail={() => setPhotoFailed(true)} />
              ) : hasPhoto ? (
                <div className={styles.ph}>{photo === 'side' ? '본체 옆면 사진 자리' : '후면 단자 사진 자리'}</div>
              ) : (
                <div className={styles.ph}>상품 사진 없음</div>
              )}
            </div>
            {showThumbs ? (
              <div className={styles.th} role="group" aria-label="상품 사진 선택">
                {gallery
                  ? photoSrcs.map((src, index) => (
                      <button
                        key={src}
                        type="button"
                        aria-pressed={photoIndex === index}
                        aria-label={index === 0 ? '대표 사진' : '추가 사진 ' + index}
                        onClick={() => setPhotoIndex(index)}
                      >
                        <ProductPhoto src={src} alt="" />
                      </button>
                    ))
                  : PHOTOS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={photo === item.id}
                        aria-label={item.label}
                        onClick={() => setPhoto(item.id)}
                      >
                        {item.id === 'front' ? <img src={photoSrc} alt="" /> : item.label.replace(' 사진', '')}
                      </button>
                    ))}
              </div>
            ) : null}
            {product.photoNote ? <p className={styles.note}>{product.photoNote}</p> : null}
          </div>
          <div className={styles.info}>
            <span className={styles.cat}>{product.category}</span>
            {product.soldOut ? <span className={styles.sold}>품절</span> : null}
            <h1>{product.name}</h1>
            <p className={styles.price}>
              {product.price.toLocaleString('ko-KR')}
              <small>원</small>
            </p>
            <dl className={styles.rows}>
              {product.stock ? <><dt>재고</dt><dd>{product.stock}</dd></> : null}
              <dt>배송비</dt>
              <dd>
                <b>{product.shippingFee}</b>
              </dd>
              <dt>배송 방법</dt>
              <dd>{product.shippingMethod}</dd>
              <dt>판매자</dt>
              <dd>{product.seller}</dd>
              <dt>A/S</dt>
              <dd>{product.asPhone}</dd>
            </dl>
            <OptionBox
              product={product}
              optionId={optionId}
              qty={qty}
              stock={stock}
              showQuantity={showQuantity}
              onOption={changeOption}
              onQty={changeQty}
              selectId="shop-option"
            />
            <div className={styles.total}>
              <span>총 상품 금액 <small>(배송비 제외)</small></span>
              <b aria-live="polite">{totalText}</b>
            </div>
            <div className={emailHref ? `${styles.buy} ${styles.buyWithEmail}` : styles.buy}>
              <ConsultLink className={styles.consult} />
              {emailHref ? <a className={`${styles.consult} ${styles.emailConsult}`} href={emailHref}>이메일 상담</a> : null}
            </div>
            {!product.soldOut && product.depositAccount ? (
              <section className={styles.deposit} aria-label={product.depositTitle}>
                <p><strong>{product.depositTitle}</strong></p>
                <p>{product.depositAccount}</p>
                <p>{product.depositNote}</p>
              </section>
            ) : null}
          </div>
        </div>

        <div className={styles.body}>
          <div>
            <div className={styles.tabs}>
              <a href="#s1">상세정보</a>
              <a href="#s2">상품정보 고시</a>
              <a href="#s3">배송·교환·반품</a>
            </div>
            <section className={styles.sec} id="s1">
              <div className={open ? styles.foldOpen : styles.fold}>
                <div className={styles.dHead}>
                  <h3>{product.detailTitle}</h3>
                  {product.detailLead ? <p>{product.detailLead}</p> : null}
                </div>
                {gallery ? (
                  photoSrcs[0] ? (
                    <ProductPhoto className={styles.dImg} src={photoSrcs[0]} alt={product.photoAlt} />
                  ) : null
                ) : hasPhoto ? (
                  <img className={styles.dImg} src={photoSrc} alt={product.photoAlt} />
                ) : null}
                {open && product.detailAiNote ? <p className={styles.detailNote}>{product.detailAiNote}</p> : null}
                {product.detailBand ? <p className={styles.band}>{product.detailBand}</p> : null}
                {product.detailWrite ? <p className={styles.detailNote}>{product.detailWrite}</p> : null}
                {product.detailHtml ? (
                  <div className={styles.detailNote} dangerouslySetInnerHTML={{ __html: product.detailHtml }} />
                ) : null}
                <h2>본체 사양</h2>
                {hasSpecs ? (
                  <table className={styles.spec}>
                    <tbody>
                      {product.specs.map(([label, value]) => (
                        <tr key={label}>
                          <th>{label}</th>
                          <td>{value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className={styles.empty}>사양 정보가 없습니다.</p>
                )}
                {open && product.installTitle ? (
                  <div className={styles.install}>
                    <h2>{product.installTitle}</h2>
                    <p>{product.installLead}</p>
                    <p>{product.installNote}</p>
                  </div>
                ) : null}
                {open && product.licenseNote ? <p className={styles.license}>{product.licenseNote}</p> : null}
              </div>
              <button
                className={styles.expand}
                type="button"
                aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
              >
                {open ? '상세정보 접기' : '상세정보 펼쳐보기'}
              </button>
            </section>
            <section className={styles.sec} id="s2">
              <h2>상품정보제공고시</h2>
              <table className={styles.specSmall}>
                <tbody>
                  {product.notice.map(([label, value]) => (
                    <tr key={label}>
                      <th>{label}</th>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className={styles.sec} id="s3">
              <h2>배송·교환·반품·A/S</h2>
              <table className={styles.specSmall}>
                <tbody>
                  {product.policy.map(([label, value]) => (
                    <tr key={label}>
                      <th>{label}</th>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
          <aside className={styles.side} aria-label="구매 상담">
            <p className={styles.sideName}>{product.shortName}</p>
            <OptionBox
              product={product}
              optionId={optionId}
              qty={qty}
              stock={stock}
              showQuantity={showQuantity}
              onOption={changeOption}
              onQty={changeQty}
              selectId="shop-option-side"
            />
            <div className={styles.total}>
              <span>총 상품 금액 <small>(배송비 제외)</small></span>
              <b>{totalText}</b>
            </div>
            <div className={styles.buy}>
              <ConsultLink className={styles.consult} />
            </div>
          </aside>
        </div>

        <section className={styles.more} aria-labelledby="shop-related">
          <h2 id="shop-related">
            다른 구성 상품 {relatedProducts ? null : <span className={styles.ex}>예시</span>}
          </h2>
          <div className={styles.cards}>
            {related.map((item) => (
              <a key={item.id} className={styles.card} href={'/shop/' + item.id}>
                <div className={styles.cardPic}>
                  {item.photoSrc ? (
                    <ProductPhoto src={item.photoSrc} alt="" />
                  ) : item.hasPhoto && relatedPhotoSrc ? (
                    <img src={relatedPhotoSrc} alt="" />
                  ) : (
                    <div className={styles.ph}>상품 사진 없음</div>
                  )}
                </div>
                <div className={styles.cardBody}>
                  <h3>{item.shortName}</h3>
                  <p>
                    {item.category}
                    {item.soldOut ? <span className={styles.sold}>품절</span> : null}
                  </p>
                  <b>{formatWon(item.price)}</b>
                </div>
              </a>
            ))}
          </div>
        </section>
      </main>
      <div className={styles.bar}>
        <div>
          <small>{showQuantity ? '총 상품 금액 (배송비 제외)' : '판매가'}</small>
          <b>{formatWon(hasOptions && !optionId ? product.price : total)}</b>
        </div>
        <ConsultLink className={styles.consult} />
      </div>
    </>
  );
}
