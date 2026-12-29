import {
  CASE_PHOTO_TARGET_BYTES,
  keepCasePhotoOriginal,
} from './case-photo-resize.js';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(CASE_PHOTO_TARGET_BYTES === 300 * 1024, 'target is 300KB');
assert(keepCasePhotoOriginal({ size: CASE_PHOTO_TARGET_BYTES }) === true, '300KB stays original');
assert(keepCasePhotoOriginal({ size: CASE_PHOTO_TARGET_BYTES - 1 }) === true, 'under 300KB stays original');
assert(keepCasePhotoOriginal({ size: CASE_PHOTO_TARGET_BYTES + 1 }) === false, 'over 300KB is resized');
assert(keepCasePhotoOriginal(null) === false, 'missing file is not kept');

console.log('case-photo-resize.check.js passed');
