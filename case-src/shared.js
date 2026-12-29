import { createClient } from '@supabase/supabase-js';

const { supabaseUrl, publishableKey, shopUrl, casesSource } = YNPC_CONFIG;

export const usePostgresCases = casesSource === 'postgres';

export const categories = {
  assembly: '조립PC 출고', office: '사무실', academy: '학원', store: '매장 설치',
};
export const statuses = { draft: '임시저장', published: '공개', private: '비공개' };
export const caseTable = 'installation_cases';
export const photoBucket = 'installation-case-photos';
export const phoneLink = 'tel:01047882336';
export const maxPhotos = 10;
export const maxFileBytes = 5 * 1024 * 1024;
export const allowedImages = ['image/jpeg', 'image/png', 'image/webp'];
export const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');
export const caseUrl = (id) => '/cases/' + id;

export function getClient(staff = false) {
  if (!supabaseUrl || !publishableKey) return null;
  return createClient(supabaseUrl, publishableKey, {
    auth: staff
      ? { storage: window.sessionStorage, detectSessionInUrl: false }
      : { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}

export function approvedProductUrl(value) {
  if (!shopUrl || !value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === shopUrl &&
      !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function make(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function dateText(value) {
  return value ? value.slice(0, 10).replaceAll('-', '. ') : '';
}

export function bindPhoneDialog() {
  const dialog = document.querySelector('#consult');
  if (!dialog) return;
  const copy = dialog.querySelector('#phone-copy');
  let opener;

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="tel:"]');
    if (!link || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    event.preventDefault();
    opener = link;
    copy.textContent = '번호 복사';
    dialog.showModal();
  });
  dialog.querySelector('[aria-label="닫기"]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => opener?.focus());
  copy.addEventListener('click', async () => {
    const number = dialog.querySelector('#phone-num');
    try {
      await navigator.clipboard.writeText(number.textContent);
      copy.textContent = '복사됨';
    } catch {
      window.getSelection().selectAllChildren(number);
    }
  });
}

export async function photoObjectUrl(client, path) {
  const { data, error } = await client.storage.from(photoBucket).download(path, {}, { cache: 'no-store' });
  if (error || !data || !allowedImages.includes(data.type.split(';')[0])) return '';
  return URL.createObjectURL(data);
}
