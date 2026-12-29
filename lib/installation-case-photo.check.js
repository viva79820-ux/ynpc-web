import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  detectCasePhotoType,
  isCasePhotoPath,
  saveInstallationCasePhoto,
} from './installation-case-photo.js';

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00]);
const caseId = '11111111-1111-4111-8111-111111111111';

assert.equal(detectCasePhotoType(jpeg), 'jpg');
assert.equal(detectCasePhotoType(png), 'png');
assert.equal(detectCasePhotoType(webp), 'webp');
assert.equal(detectCasePhotoType(gif), null);

const root = await mkdtemp(path.join(tmpdir(), 'ynpc-case-photo-'));
try {
  const savedJpg = await saveInstallationCasePhoto(caseId, jpeg, root);
  assert.equal(isCasePhotoPath(savedJpg.photoPath), true);
  assert.equal(savedJpg.photoPath.startsWith(caseId + '/'), true);
  assert.equal(savedJpg.photoPath.endsWith('.jpg'), true);
  const written = await readFile(path.join(root, savedJpg.photoPath));
  assert.equal(written[0], 0xff);

  const savedPng = await saveInstallationCasePhoto(caseId, png, root);
  assert.equal(savedPng.photoPath.endsWith('.png'), true);
  const savedWebp = await saveInstallationCasePhoto(caseId, webp, root);
  assert.equal(savedWebp.photoPath.endsWith('.webp'), true);

  let rejectedGif = false;
  try {
    await saveInstallationCasePhoto(caseId, gif, root);
  } catch (error) {
    rejectedGif = error?.code === 'CASE_PHOTO_INVALID';
  }
  assert.equal(rejectedGif, true);

  let rejectedId = false;
  try {
    await saveInstallationCasePhoto('not-a-uuid', jpeg, root);
  } catch (error) {
    rejectedId = error?.code === 'CASE_PHOTO_INVALID';
  }
  assert.equal(rejectedId, true);
} finally {
  await rm(root, { recursive: true, force: true });
}

console.log('passed');
