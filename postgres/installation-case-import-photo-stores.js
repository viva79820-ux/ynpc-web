/** 사례 이전에 넘길 Supabase 원본 읽기와 비공개 Blob 대상 읽기·쓰기를 만든다. */

import { isCasePhotoPath } from '../lib/installation-case-photo.js';

export const CASE_PHOTO_SOURCE_BUCKET = 'installation-case-photos';

const BLOB_PREFIX = 'installation-cases/';
const contentTypes = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

function blobPathname(photoPath) {
  return `${BLOB_PREFIX}${photoPath}`;
}

function photoType(photoPath) {
  return String(photoPath).slice(String(photoPath).lastIndexOf('.') + 1);
}

async function bytesFromBlob(data) {
  if (!data || typeof data.arrayBuffer !== 'function') return null;
  const bytes = new Uint8Array(await data.arrayBuffer());
  return bytes.byteLength ? bytes : null;
}

async function bytesFromStream(stream) {
  if (!stream) return null;
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return bytes.byteLength ? bytes : null;
}

export function createInstallationCaseImportPhotoStores(providers) {
  const supabase = providers?.supabase;
  const blob = providers?.blob;
  if (!supabase?.storage || typeof supabase.storage.from !== 'function') {
    throw new Error('Supabase 저장소 클라이언트가 필요합니다.');
  }
  if (!blob || typeof blob.get !== 'function' || typeof blob.put !== 'function') {
    throw new Error('비공개 Blob SDK가 필요합니다.');
  }

  async function readSource(photoPath) {
    if (!isCasePhotoPath(photoPath)) return null;
    const { data, error } = await supabase.storage
      .from(CASE_PHOTO_SOURCE_BUCKET)
      .download(photoPath, {}, { cache: 'no-store' });
    if (error || !data) return null;
    return bytesFromBlob(data);
  }

  async function readTarget(photoPath) {
    if (!isCasePhotoPath(photoPath)) return null;
    const result = await blob.get(blobPathname(photoPath), { access: 'private' });
    if (!result || result.statusCode !== 200) return null;
    return bytesFromStream(result.stream);
  }

  async function writeTarget(photoPath, bytes) {
    if (!isCasePhotoPath(photoPath)) {
      throw new Error('사진 경로가 올바르지 않습니다.');
    }
    const pathname = blobPathname(photoPath);
    const saved = await blob.put(pathname, Buffer.from(bytes), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: contentTypes[photoType(photoPath)],
    });
    if (saved?.pathname !== pathname) {
      throw new Error('사진 저장 경로가 올바르지 않습니다.');
    }
  }

  return { readSource, readTarget, writeTarget };
}
