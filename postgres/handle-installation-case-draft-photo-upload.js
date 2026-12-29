/** 직원 초안 사진 업로드. 권한 확인 뒤 파일을 저장하고, 성공한 뒤에만 DB 참조를 남긴다. */

import {
  detectCasePhotoType,
  MAX_CASE_PHOTO_BYTES,
} from '../lib/installation-case-photo.js';
import {
  addInstallationCaseDraftPhoto,
  readInstallationCaseDraftPhotoState,
} from './add-installation-case-draft-photo.js';

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');

function jsonResult(status, body) {
  return { status, body };
}

function denied(access) {
  const status = access?.status === 403 ? 403 : 401;
  return jsonResult(status, { ok: false });
}

function queryOn(client) {
  return (sql, params) => client.query(sql, params);
}

export async function handleInstallationCaseDraftPhotoUpload({
  requireStaff,
  pool,
  headers,
  id,
  bytes,
  savePhoto,
  removePhoto,
} = {}) {
  if (typeof requireStaff !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let access;
  try {
    access = await requireStaff(headers);
  } catch {
    return jsonResult(500, { ok: false });
  }
  if (!access?.ok) return denied(access);

  const caseId = String(id ?? '');
  if (!isUuid(caseId)) {
    return jsonResult(400, { ok: false, message: '사례 ID가 올바르지 않습니다.' });
  }
  if (!bytes || !bytes.byteLength) {
    return jsonResult(400, { ok: false, message: '사진 파일이 필요합니다.' });
  }
  if (bytes.byteLength > MAX_CASE_PHOTO_BYTES) {
    return jsonResult(400, { ok: false, message: '사진 용량이 너무 큽니다.' });
  }
  if (!detectCasePhotoType(bytes)) {
    return jsonResult(400, { ok: false, message: 'JPG, PNG, WebP 사진만 올릴 수 있습니다.' });
  }
  if (typeof savePhoto !== 'function') {
    return jsonResult(503, { ok: false, message: '사진 저장소 설정이 필요합니다.' });
  }
  if (!pool || typeof pool.connect !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let client;
  let photoPath = '';
  try {
    client = await pool.connect();
    const query = queryOn(client);
    const draft = await readInstallationCaseDraftPhotoState(query, caseId);
    if (draft.photo_paths.length >= 10) {
      return jsonResult(400, { ok: false, message: '사진은 대표 사진을 포함해 최대 10장까지 등록합니다.' });
    }

    try {
      const savedFile = await savePhoto(caseId, bytes);
      photoPath = savedFile?.photoPath || '';
    } catch (error) {
      if (error?.code === 'CASE_PHOTO_INVALID') {
        return jsonResult(400, { ok: false, message: error.message });
      }
      return jsonResult(500, { ok: false });
    }
    if (!photoPath) return jsonResult(500, { ok: false });

    try {
      const saved = await addInstallationCaseDraftPhoto(query, caseId, photoPath);
      return jsonResult(200, { ok: true, photoPath, case: saved });
    } catch (error) {
      if (typeof removePhoto === 'function') {
        await removePhoto(photoPath);
      }
      if (error?.code === 'CASE_PHOTO_INVALID') {
        return jsonResult(400, { ok: false, message: error.message });
      }
      if (error?.code === 'CASE_DRAFT_NOT_FOUND') {
        return jsonResult(404, { ok: false, message: error.message });
      }
      return jsonResult(500, { ok: false });
    }
  } catch (error) {
    if (error?.code === 'CASE_PHOTO_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'CASE_DRAFT_NOT_FOUND') {
      return jsonResult(404, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}
