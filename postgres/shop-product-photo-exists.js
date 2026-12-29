/** 로컬 상품 사진 폴더에서 대표 사진 파일 존재만 확인한다. 실제 저장소는 아직 고르지 않았다. */

import { lstat, realpath } from 'node:fs/promises';
import path from 'node:path';

function isInsideRoot(rootReal, targetReal) {
  const relative = path.relative(rootReal, targetReal);
  if (!relative || path.isAbsolute(relative)) return false;
  return relative.split(path.sep)[0] !== '..';
}

export function shopPhotoRoot() {
  const value = process.env.YNPC_SHOP_PHOTO_DIR;
  return value && String(value).trim() ? String(value).trim() : '';
}

export function createShopProductPhotoExists(rootDirectory) {
  const root = path.resolve(String(rootDirectory || ''));

  return async function photoExists(photoRef) {
    const ref = String(photoRef || '').trim();
    if (!ref || path.isAbsolute(ref)) return false;
    if (ref.split(/[\\/]/).includes('..')) return false;
    try {
      const rootReal = await realpath(root);
      const candidate = path.resolve(rootReal, ref);
      if (!isInsideRoot(rootReal, candidate)) return false;
      const fileReal = await realpath(candidate);
      if (!isInsideRoot(rootReal, fileReal)) return false;
      const info = await lstat(fileReal);
      return info.isFile() && info.size > 0;
    } catch {
      return false;
    }
  };
}
