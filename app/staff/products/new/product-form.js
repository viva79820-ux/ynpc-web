'use client';

import StaffProfile from '../../../../components/staff-profile';

import { useEffect, useMemo, useRef, useState } from 'react';
import { OFFICE_EQUIPMENT_FIELDS, OFFICE_EQUIPMENT_NOTICE } from './disclosure-fields';
import {
  formatNumber,
  NOTICE_ITEM_OFFICE,
  NOTICE_ITEM_OTHER,
  parseWholeNumber,
  PRODUCT_SECTIONS,
  validateProductDraft,
  visibleOfficeEquipmentValueFields,
} from './product-validation';
import { resizeShopProductPhoto } from './product-photo-resize';
import { emptyProductSalesFields, productFieldsFromSalesSettings } from './sales-settings-defaults';
import styles from './page.module.css';

const SECTIONS = PRODUCT_SECTIONS;

function emptyDisclosure() {
  return Object.fromEntries(
    OFFICE_EQUIPMENT_FIELDS.filter((field) => field.role === 'value').map((field) => [field.key, '']),
  );
}

function ChoiceSeg({ value, onChange, options }) {
  return (
    <div className={styles.seg}>
      {options.map(([id, label]) => (
        <button key={id || 'unknown'} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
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

function draftLoadMessage(status) {
  if (status === 401) return '로그인이 필요합니다.';
  if (status === 403) return '직원만 볼 수 있습니다.';
  if (status === 404) return '상품을 찾을 수 없습니다.';
  if (status === 503) return '판매관리 연결 설정이 필요합니다.';
  return '상품을 불러오지 못했습니다.';
}

function loadedProductMessage(status) {
  if (status === 'on_sale') return '판매 중 상품을 불러왔습니다.';
  if (status === 'stopped') return '판매 중지 상품을 불러왔습니다.';
  return '임시저장 초안을 불러왔습니다.';
}

function SavedPhotoThumb({ src, alt, missingText }) {
  const [missing, setMissing] = useState(false);
  if (missing) return <span className={styles.missingPhoto}>{missingText}</span>;
  return <img alt={alt} src={src} onError={() => setMissing(true)} />;
}

export default function ProductForm({ requestedId = '' }) {
  const photosRef = useRef({ main: null, extra: [] });
  const [menuOpen, setMenuOpen] = useState(false);
  const menuBtnRef = useRef(null);
  const menuCloseRef = useRef(null);
  const menuWasOpen = useRef(false);
  const [category, setCategory] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [useOptions, setUseOptions] = useState(false);
  const [options, setOptions] = useState([emptyOption()]);
  const [mainPhoto, setMainPhoto] = useState(null);
  const [extraPhotos, setExtraPhotos] = useState([]);
  const [detailMode, setDetailMode] = useState('write');
  const [editorMode, setEditorMode] = useState('write');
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
  const [noticeItem, setNoticeItem] = useState('');
  const [imported, setImported] = useState('');
  const [parallelImport, setParallelImport] = useState('');
  const [portable, setPortable] = useState('');
  const [disclosure, setDisclosure] = useState(emptyDisclosure);
  const [shipFee, setShipFee] = useState('');
  const [shipAmount, setShipAmount] = useState('');
  const [islandFee, setIslandFee] = useState('');
  const [shipPeriod, setShipPeriod] = useState('');
  const [shipMethod, setShipMethod] = useState('');
  const [returnFee, setReturnFee] = useState('');
  const [exchangeFee, setExchangeFee] = useState('');
  const [asPhone, setAsPhone] = useState('010-4788-2336');
  const [asGuide, setAsGuide] = useState('');
  const [special, setSpecial] = useState('');
  const [message, setMessage] = useState('필수 항목을 채우면 판매를 시작할 수 있습니다.');
  const [messageError, setMessageError] = useState(false);
  const [draftId, setDraftId] = useState('');
  const [productStatus, setProductStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const preparingPhotoCountRef = useRef(0);
  const mainPhotoPickRef = useRef(0);
  const extraPhotoPickRef = useRef(0);
  const [savedMainPhotoRef, setSavedMainPhotoRef] = useState('');
  const [savedExtraPhotoRefs, setSavedExtraPhotoRefs] = useState([]);
  const [draftLoadState, setDraftLoadState] = useState('loading');
  const [draftLoadError, setDraftLoadError] = useState('');

  const validation = useMemo(
    () =>
      validateProductDraft({
        category,
        name,
        price,
        stock,
        useOptions,
        options,
        hasMainPhoto: Boolean(mainPhoto) || Boolean(savedMainPhotoRef),
        writeText,
        htmlText,
        condition,
        kc,
        kcNo,
        energy,
        energyGrade,
        noticeItem,
        imported,
        parallelImport,
        portable,
        disclosure,
        shipFee,
        shipMethod,
        shipAmount,
        islandFee,
        returnFee,
        exchangeFee,
        asPhone,
        asGuide,
      }),
    [
      category,
      name,
      price,
      stock,
      useOptions,
      options,
      mainPhoto,
      savedMainPhotoRef,
      writeText,
      htmlText,
      condition,
      kc,
      kcNo,
      energy,
      energyGrade,
      noticeItem,
      imported,
      parallelImport,
      portable,
      disclosure,
      shipFee,
      shipMethod,
      shipAmount,
      islandFee,
      returnFee,
      exchangeFee,
      asPhone,
      asGuide,
    ],
  );
  const { checks, missing, shownStock, numberIssues } = validation;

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

  function applySalesFields(fields) {
    setShipFee(fields.shipFee);
    setShipAmount(fields.shipAmount);
    setIslandFee(fields.islandFee);
    setShipPeriod(fields.shipPeriod);
    setShipMethod(fields.shipMethod);
    setReturnFee(fields.returnFee);
    setExchangeFee(fields.exchangeFee);
    setAsGuide(fields.asGuide);
  }

  useEffect(() => {
    let cancelled = false;
    async function loadNewProductDefaults() {
      setDraftLoadState('loading');
      setDraftLoadError('');
      applySalesFields(emptyProductSalesFields());
      try {
        const response = await fetch('/api/staff/sales-settings', { cache: 'no-store' });
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (response.ok && body?.ok && body.settings) {
          applySalesFields(productFieldsFromSalesSettings(body.settings));
        }
        setDraftLoadState('ready');
      } catch {
        if (cancelled) return;
        setDraftLoadState('ready');
      }
    }
    async function loadDraft() {
      setDraftLoadState('loading');
      setDraftLoadError('');
      try {
        const response = await fetch(`/api/staff/products/${encodeURIComponent(requestedId)}`, {
          cache: 'no-store',
        });
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok || !body?.ok || !body.product?.id) {
          setDraftLoadError(body?.message || draftLoadMessage(response.status));
          setDraftLoadState('error');
          return;
        }
        const draft = body.product;
        setDraftId(draft.id);
        setProductStatus(draft.status || '');
        setCategory(draft.category || '');
        setName(draft.name || '');
        setPrice(draft.price || '');
        setStock(draft.stock || '');
        setUseOptions(Boolean(draft.useOptions));
        setOptions(Array.isArray(draft.options) && draft.options.length ? draft.options : [emptyOption()]);
        setSavedMainPhotoRef(draft.mainPhotoRef || '');
        setSavedExtraPhotoRefs(Array.isArray(draft.extraPhotoRefs) ? draft.extraPhotoRefs : []);
        setDetailMode(draft.detailMode === 'html' ? 'html' : 'write');
        setEditorMode(draft.detailMode === 'html' ? 'html' : 'write');
        setWriteText(draft.writeText || '');
        setHtmlText(draft.htmlText || '');
        setCondition(draft.condition || '');
        setModel(draft.model || '');
        setBrand(draft.brand || '');
        setMaker(draft.maker || '');
        setOrigin(draft.origin || '');
        setKc(draft.kc || '');
        setKcOrg(draft.kcOrg || '');
        setKcNo(draft.kcNo || '');
        setEnergy(draft.energy || '');
        setEnergyGrade(draft.energyGrade || '');
        setNoticeItem(draft.noticeItem || '');
        setImported(draft.imported || '');
        setParallelImport(draft.parallelImport || '');
        setPortable(draft.portable || '');
        setDisclosure({ ...emptyDisclosure(), ...(draft.disclosure || {}) });
        setShipFee(draft.shipFee || '');
        setShipAmount(draft.shipAmount || '');
        setIslandFee(draft.islandFee || '');
        setShipPeriod(draft.shipPeriod || '');
        setShipMethod(draft.shipMethod || '');
        setReturnFee(draft.returnFee || '');
        setExchangeFee(draft.exchangeFee || '');
        setAsPhone(draft.asPhone || '');
        setAsGuide(draft.asGuide || '');
        setSpecial(draft.special || '');
        setMessage(loadedProductMessage(draft.status));
        setMessageError(false);
        setDraftLoadState('ready');
      } catch {
        if (cancelled) return;
        setDraftLoadError('상품을 불러오지 못했습니다.');
        setDraftLoadState('error');
      }
    }
    if (requestedId) loadDraft();
    else loadNewProductDefaults();
    return () => {
      cancelled = true;
    };
  }, [requestedId]);

  function readImage(file) {
    if (!file || !file.type.startsWith('image/')) return null;
    return { name: file.name, url: URL.createObjectURL(file), file, photoRef: '' };
  }

  async function preparePhoto(file) {
    if (!file || !file.type.startsWith('image/')) return null;
    const resized = await resizeShopProductPhoto(file);
    return readImage(resized);
  }

  function photoResizeMessage(error) {
    return error?.code === 'SHOP_PHOTO_RESIZE' ? error.message : '사진을 줄이지 못했습니다.';
  }

  function beginPreparingPhoto() {
    preparingPhotoCountRef.current += 1;
    setPreparingPhoto(true);
  }

  function endPreparingPhoto() {
    preparingPhotoCountRef.current = Math.max(0, preparingPhotoCountRef.current - 1);
    if (preparingPhotoCountRef.current === 0) setPreparingPhoto(false);
  }

  function uploadMessage(status, body) {
    if (status === 401) return '로그인이 필요합니다.';
    if (status === 403) return '직원만 사진을 올릴 수 있습니다.';
    if (status === 503) return body?.message || '사진 저장소 설정이 필요합니다.';
    return body?.message || '사진을 올리지 못했습니다.';
  }

  async function uploadPhotoFile(file) {
    const resized = await resizeShopProductPhoto(file);
    const data = new FormData();
    data.append('file', resized);
    const response = await fetch('/api/staff/products/photos', { method: 'POST', body: data });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body?.ok || !body.photoRef) {
      const error = new Error(uploadMessage(response.status, body));
      error.status = response.status;
      throw error;
    }
    return body.photoRef;
  }

  async function uploadPendingPhotos() {
    let nextMain = mainPhoto;
    let nextMainRef = savedMainPhotoRef;
    if (nextMain?.file && !nextMain.photoRef) {
      const photoRef = await uploadPhotoFile(nextMain.file);
      nextMain = { ...nextMain, photoRef };
      nextMainRef = photoRef;
      setMainPhoto(nextMain);
      setSavedMainPhotoRef(photoRef);
    } else if (nextMain?.photoRef) {
      nextMainRef = nextMain.photoRef;
    }

    const nextExtras = [];
    let nextExtraRefs = [...savedExtraPhotoRefs];
    for (let index = 0; index < extraPhotos.length; index += 1) {
      const photo = extraPhotos[index];
      if (photo.photoRef) {
        nextExtras.push(photo);
        if (!nextExtraRefs.includes(photo.photoRef)) nextExtraRefs.push(photo.photoRef);
        continue;
      }
      try {
        const photoRef = await uploadPhotoFile(photo.file);
        const uploaded = { ...photo, photoRef };
        nextExtras.push(uploaded);
        nextExtraRefs = [...nextExtraRefs, photoRef];
        setExtraPhotos([...nextExtras, ...extraPhotos.slice(index + 1)]);
        setSavedExtraPhotoRefs(nextExtraRefs);
      } catch (error) {
        setExtraPhotos([...nextExtras, photo, ...extraPhotos.slice(index + 1)]);
        throw error;
      }
    }
    setExtraPhotos(nextExtras);
    setSavedExtraPhotoRefs(nextExtraRefs);
    return { mainPhotoRef: nextMainRef, extraPhotoRefs: nextExtraRefs };
  }

  async function onMainFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const token = mainPhotoPickRef.current + 1;
    mainPhotoPickRef.current = token;
    beginPreparingPhoto();
    setMessageError(false);
    setMessage('사진을 줄이는 중입니다.');
    try {
      const photo = await preparePhoto(file);
      if (token !== mainPhotoPickRef.current || !photo) return;
      setMainPhoto((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return photo;
      });
      setMessage('필수 항목을 채우면 판매를 시작할 수 있습니다.');
    } catch (error) {
      if (token !== mainPhotoPickRef.current) return;
      setMessageError(true);
      setMessage(photoResizeMessage(error));
    } finally {
      endPreparingPhoto();
    }
  }

  async function onExtraFiles(event) {
    const files = [...(event.target.files || [])].filter((file) => file?.type.startsWith('image/'));
    event.target.value = '';
    if (!files.length) return;
    const token = extraPhotoPickRef.current + 1;
    extraPhotoPickRef.current = token;
    beginPreparingPhoto();
    setMessageError(false);
    setMessage('사진을 줄이는 중입니다.');
    const prepared = [];
    try {
      for (const file of files) {
        prepared.push(await preparePhoto(file));
      }
      if (token !== extraPhotoPickRef.current) {
        prepared.forEach((photo) => photo?.url && URL.revokeObjectURL(photo.url));
        return;
      }
      const photos = prepared.filter(Boolean);
      if (photos.length) setExtraPhotos((prev) => [...prev, ...photos]);
      setMessage('필수 항목을 채우면 판매를 시작할 수 있습니다.');
    } catch (error) {
      if (token !== extraPhotoPickRef.current) {
        prepared.forEach((photo) => photo?.url && URL.revokeObjectURL(photo.url));
        return;
      }
      const photos = prepared.filter(Boolean);
      if (photos.length) setExtraPhotos((prev) => [...prev, ...photos]);
      setMessageError(true);
      setMessage(photoResizeMessage(error));
    } finally {
      endPreparingPhoto();
    }
  }

  function removeExtra(index) {
    setExtraPhotos((prev) => {
      const photo = prev[index];
      URL.revokeObjectURL(photo.url);
      if (photo.photoRef) {
        setSavedExtraPhotoRefs((refs) => refs.filter((ref) => ref !== photo.photoRef));
      }
      return prev.filter((_, i) => i !== index);
    });
  }

  function saleStartBlocked() {
    // 고시 품목 미선택·미지원은 판매 시작 API가 이유를 돌려준다. 입력란은 바꾸지 않는다.
    const blocking =
      noticeItem === NOTICE_ITEM_OFFICE ? missing : missing.filter(([id]) => id !== 'r7');
    if (blocking.length) {
      setMessageError(true);
      setMessage('아직 채우지 않은 곳: ' + blocking.map(([, label]) => label).join(', '));
      document.getElementById(blocking[0][0])?.scrollIntoView({ behavior: 'smooth' });
      return true;
    }
    if (numberIssues.length) {
      setMessageError(true);
      setMessage('숫자 입력을 확인해 주세요: ' + numberIssues.join(', '));
      return true;
    }
    return false;
  }

  function draftPayload(photoRefs) {
    return {
      id: draftId || undefined,
      category,
      name,
      price,
      stock,
      useOptions,
      options,
      detailMode: editorMode,
      writeText,
      htmlText,
      condition,
      model,
      brand,
      maker,
      origin,
      kc,
      kcOrg,
      kcNo,
      energy,
      energyGrade,
      noticeItem,
      imported,
      parallelImport,
      portable,
      disclosure,
      shipFee,
      shipAmount,
      islandFee,
      shipPeriod,
      shipMethod,
      returnFee,
      exchangeFee,
      asPhone,
      asGuide,
      special,
      mainPhotoRef: photoRefs?.mainPhotoRef || savedMainPhotoRef || undefined,
      extraPhotoRefs: photoRefs?.extraPhotoRefs || savedExtraPhotoRefs,
    };
  }

  const editingListedProduct = productStatus === 'on_sale' || productStatus === 'stopped';

  async function persistDraft() {
    if (draftLoadState !== 'ready') {
      setMessageError(true);
      setMessage(draftLoadError || '상품을 불러온 뒤에 저장할 수 있습니다.');
      return '';
    }
    if (productStatus === 'on_sale' && saleStartBlocked()) {
      return '';
    }
    if (preparingPhoto) {
      setMessageError(true);
      setMessage('사진을 줄이는 중입니다.');
      return '';
    }
    const invalidNumbers = [price, stock, shipAmount, islandFee, returnFee, exchangeFee]
      .concat(options.flatMap((row) => [row?.extra, row?.stock]))
      .some((value) => {
        const parsed = parseWholeNumber(value);
        return parsed.status === 'invalid' || parsed.status === 'overflow';
      });
    if (invalidNumbers) {
      setMessageError(true);
      setMessage('숫자 입력을 확인해 주세요.');
      return '';
    }
    setSaving(true);
    setMessageError(false);
    setMessage('사진을 올리는 중입니다.');
    try {
      const photoRefs = await uploadPendingPhotos();
      setMessage(editingListedProduct ? '상품을 저장하는 중입니다.' : '임시저장 중입니다.');
      const payload = draftPayload(photoRefs);
      const response = editingListedProduct
        ? await fetch(`/api/staff/products/${encodeURIComponent(draftId)}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await fetch('/api/staff/products/drafts', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          });
      const body = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setMessageError(true);
        setMessage('로그인이 필요합니다.');
        return '';
      }
      if (response.status === 403) {
        setMessageError(true);
        setMessage('직원만 저장할 수 있습니다.');
        return '';
      }
      if (!response.ok || !body?.ok || !body.product?.id) {
        setMessageError(true);
        setMessage(body?.message || (editingListedProduct ? '상품을 저장하지 못했습니다.' : '임시저장하지 못했습니다.'));
        return '';
      }
      setDraftId(body.product.id);
      if (body.product.status) setProductStatus(body.product.status);
      return body.product.id;
    } catch (error) {
      setMessageError(true);
      setMessage(
        typeof error?.status === 'number' || error?.code === 'SHOP_PHOTO_RESIZE'
          ? error.message
          : editingListedProduct
            ? '상품을 저장하지 못했습니다.'
            : '임시저장하지 못했습니다.',
      );
      return '';
    } finally {
      setSaving(false);
    }
  }

  async function saveDraft() {
    const id = await persistDraft();
    if (id) setMessage(editingListedProduct ? '상품을 저장했습니다.' : '임시저장했습니다.');
  }

  async function startSale() {
    if (saleStartBlocked()) return;
    const id = await persistDraft();
    if (!id) return;
    setSaving(true);
    setMessageError(false);
    setMessage('판매를 시작하는 중입니다.');
    try {
      const response = await fetch(`/api/staff/products/${encodeURIComponent(id)}/sale-start`, {
        method: 'POST',
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setMessageError(true);
        setMessage('로그인이 필요합니다.');
        return;
      }
      if (response.status === 403) {
        setMessageError(true);
        setMessage('직원만 판매를 시작할 수 있습니다.');
        return;
      }
      if (!response.ok || !body?.ok || body.product?.status !== 'on_sale') {
        setMessageError(true);
        setMessage(body?.message || '판매를 시작하지 못했습니다.');
        return;
      }
      setMessage('판매를 시작했습니다.');
    } catch {
      setMessageError(true);
      setMessage('판매를 시작하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  function onCurrentMenu(event) {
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
          <a className={styles.brand} href="/staff" onClick={closeMenu}>
            영남컴퓨터
          </a>
          <p className={styles.brandSub}>판매관리</p>
          <nav aria-label="판매관리 메뉴">
            <a className={styles.navItem} href="/staff" onClick={closeMenu}>
              홈
            </a>
            <h2>상품</h2>
            <a className={styles.navItem} href="/staff/products" onClick={closeMenu}>
              상품 목록
            </a>
            <a
              className={styles.navCurrent}
              href="/staff/products/new"
              aria-current="page"
              onClick={onCurrentMenu}
            >
              상품 등록
            </a>
            <h2>홈페이지</h2>
            <a className={styles.navItem} href="/staff/cases" onClick={closeMenu}>
              시공사례 관리
            </a>
            <h2>설정</h2>
            <a className={styles.navItem} href="/staff/sales-settings" onClick={closeMenu}>
              판매 기준
            </a>
            <a className={styles.navItem} href="/shop" onClick={closeMenu}>
              쇼핑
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
            <StaffProfile className={styles.who} />
          </div>
          <main className={styles.main}>
            <div className={styles.hd}>
              <h1>{editingListedProduct ? '상품 수정' : '상품 등록'}</h1>
              <span className={styles.badge}>
                {productStatus === 'on_sale' ? '판매 중' : productStatus === 'stopped' ? '판매 중지' : draftId ? '임시저장' : '작성 중'}
              </span>
            </div>
            <p className={styles.note}>
              임시저장과 판매 시작은 직원 로그인 뒤에 됩니다. 판매 중이거나 판매 중지된 상품은 같은 화면에서 수정합니다.
              사진은 저장할 때 올리고, 이미 올린 사진은 다시 올리지 않습니다. 사무용기기 고시 항목은 공정거래위원회고시
              제2022-15호를 따릅니다. 다른 품목의 분류와 인증값은 직원이 확인한 값만 입력합니다.
            </p>
            {draftLoadState === 'loading' ? (
              <p className={styles.note} aria-live="polite">
                {requestedId ? '상품을 불러오는 중입니다.' : '판매 기준을 불러오는 중입니다.'}
              </p>
            ) : null}
            {draftLoadState === 'error' ? (
              <p className={styles.note} aria-live="polite">
                {draftLoadError}
              </p>
            ) : null}
            {draftLoadState === 'ready' ? (
            <form
              className={styles.reg}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                if (editingListedProduct) saveDraft();
                else startSale();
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
                      <label
                        className={`${styles.up} ${mainPhoto || savedMainPhotoRef ? styles.upOn : ''}`}
                      >
                        {mainPhoto ? (
                          <img alt="선택한 대표 이미지 미리보기" src={mainPhoto.url} />
                        ) : savedMainPhotoRef && draftId ? (
                          <SavedPhotoThumb
                            src={`/api/staff/products/${encodeURIComponent(draftId)}/photos/0`}
                            alt="저장된 대표 이미지 미리보기"
                            missingText="저장된 대표 사진을 찾을 수 없습니다."
                          />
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
                      {mainPhoto && !mainPhoto.photoRef ? (
                        <p className={styles.hint}>저장하면 이 대표 사진을 올립니다.</p>
                      ) : null}
                    </div>
                  </div>
                  <div className={styles.field}>
                    <span className={styles.label}>추가 이미지</span>
                    <div className={styles.uploads}>
                      {savedExtraPhotoRefs.map((photoRef, extraIndex) =>
                        extraPhotos.some((photo) => photo.photoRef === photoRef) ? null : (
                          <div key={photoRef}>
                            <div className={`${styles.up} ${styles.upOn}`}>
                              {draftId ? (
                                <SavedPhotoThumb
                                  src={`/api/staff/products/${encodeURIComponent(draftId)}/photos/${extraIndex + 1}`}
                                  alt={`저장된 추가 이미지 ${extraIndex + 1} 미리보기`}
                                  missingText="저장된 추가 사진을 찾을 수 없습니다."
                                />
                              ) : (
                                <span className={styles.missingPhoto}>저장된 추가 사진을 찾을 수 없습니다.</span>
                              )}
                            </div>
                          </div>
                        ),
                      )}
                      {extraPhotos.map((photo, index) => (
                        <div key={photo.url}>
                          <div className={`${styles.up} ${styles.upOn}`}>
                            <img alt={`추가 이미지 ${index + 1} 미리보기`} src={photo.url} />
                          </div>
                          <button type="button" className={styles.remove} onClick={() => removeExtra(index)}>
                            삭제
                          </button>
                          {photo.photoRef ? null : (
                            <p className={styles.hint}>저장하면 이 추가 사진을 올립니다.</p>
                          )}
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
                        <button
                          type="button"
                          aria-pressed={detailMode === 'write'}
                          onClick={() => {
                            setDetailMode('write');
                            setEditorMode('write');
                          }}
                        >
                          직접 작성
                        </button>
                        <button
                          type="button"
                          aria-pressed={detailMode === 'html'}
                          onClick={() => {
                            setDetailMode('html');
                            setEditorMode('html');
                          }}
                        >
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
                    <label className={styles.label} htmlFor="notice-item">
                      고시 품목<i className={styles.req}>*</i>
                    </label>
                    <div>
                      <select
                        id="notice-item"
                        value={noticeItem}
                        onChange={(event) => setNoticeItem(event.target.value)}
                      >
                        <option value="">선택해 주세요</option>
                        <option value={NOTICE_ITEM_OFFICE}>{OFFICE_EQUIPMENT_NOTICE.itemGroupName}</option>
                        <option value={NOTICE_ITEM_OTHER}>다른 품목</option>
                      </select>
                      <p className={styles.hint}>
                        판매 분류와 따로 고릅니다. 확인되지 않은 품목의 항목과 인증값은 채우지 않습니다.
                      </p>
                    </div>
                  </div>
                  {noticeItem === NOTICE_ITEM_OFFICE ? (
                    <>
                      <div className={styles.field}>
                        <span className={styles.label}>
                          수입 여부<i className={styles.req}>*</i>
                        </span>
                        <ChoiceSeg
                          value={imported}
                          onChange={setImported}
                          options={[
                            ['', '미확인'],
                            ['yes', '수입품'],
                            ['no', '해당 없음'],
                          ]}
                        />
                      </div>
                      {imported === 'yes' ? (
                        <div className={styles.field}>
                          <span className={styles.label}>
                            병행수입 여부<i className={styles.req}>*</i>
                          </span>
                          <ChoiceSeg
                            value={parallelImport}
                            onChange={setParallelImport}
                            options={[
                              ['', '미확인'],
                              ['yes', '병행수입'],
                              ['no', '해당 없음'],
                            ]}
                          />
                        </div>
                      ) : null}
                      <div className={styles.field}>
                        <span className={styles.label}>
                          휴대형 여부<i className={styles.req}>*</i>
                        </span>
                        <ChoiceSeg
                          value={portable}
                          onChange={setPortable}
                          options={[
                            ['', '미확인'],
                            ['yes', '휴대형'],
                            ['no', '해당 없음'],
                          ]}
                        />
                      </div>
                      <div className={styles.field}>
                        <span className={styles.label}>
                          고시 항목<i className={styles.req}>*</i>
                        </span>
                        <div>
                          <p className={styles.hint}>
                            KC 인증과 에너지소비효율등급은 상품 주요정보의 직원 선택을 따릅니다.
                          </p>
                          <div className={styles.grid2}>
                            {visibleOfficeEquipmentValueFields({
                              noticeItem,
                              kc,
                              energy,
                              imported,
                              parallelImport,
                              portable,
                            }).map((field) => (
                              <label key={field.key}>
                                {field.label}
                                {field.key === 'kcIdentifier' ? null : <i className={styles.req}>*</i>}
                                <input
                                  id={`disclosure-${field.key}`}
                                  value={disclosure[field.key] ?? ''}
                                  onChange={(event) =>
                                    setDisclosure((prev) => ({ ...prev, [field.key]: event.target.value }))
                                  }
                                />
                                {field.hint ? <span className={styles.hint}>{field.hint}</span> : null}
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : null}
                  {noticeItem === NOTICE_ITEM_OTHER ? (
                    <div className={styles.field}>
                      <span className={styles.label}>고시 항목</span>
                      <p className={styles.hint}>이 품목의 고시 항목은 아직 연결하지 않았습니다.</p>
                    </div>
                  ) : null}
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
                            : parseWholeNumber(islandFee).status !== 'ok'
                              ? '0 이상의 정수만 입력합니다.'
                              : parseWholeNumber(islandFee).value === 0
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
                      <option value="">미정</option>
                      <option value="직접배송">직접배송</option>
                      <option value="택배">택배</option>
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
                      <p className={styles.hint}>이 상품에만 적용됩니다. 새 상품은 저장된 판매 기준을 초기값으로 불러옵니다.</p>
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
                    {messageError || message !== '필수 항목을 채우면 판매를 시작할 수 있습니다.'
                    ? message
                    : missing.length
                      ? `필수 항목 ${missing.length}곳이 남았습니다.`
                      : message}
                  </span>
                  <button type="button" className={styles.btnLine} onClick={() => setDetailMode('preview')}>
                    미리보기
                  </button>
                  {editingListedProduct ? (
                    <button
                      className={styles.btn}
                      type="submit"
                      disabled={saving || preparingPhoto || draftLoadState !== 'ready'}
                    >
                      저장
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={styles.btnLine}
                        onClick={saveDraft}
                        disabled={saving || preparingPhoto || draftLoadState !== 'ready'}
                      >
                        임시저장
                      </button>
                      <button className={styles.btn} type="submit" disabled={saving || preparingPhoto || draftLoadState !== 'ready'}>
                        판매 시작
                      </button>
                    </>
                  )}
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
            ) : null}
          </main>
        </div>
      </div>
    </div>
  );
}
