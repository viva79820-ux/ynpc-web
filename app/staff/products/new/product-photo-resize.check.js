import {
  keepShopProductPhotoOriginal,
  SHOP_PHOTO_TARGET_BYTES,
} from './product-photo-resize.js';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(SHOP_PHOTO_TARGET_BYTES === 300 * 1024, 'target is 300KB');
assert(keepShopProductPhotoOriginal({ size: SHOP_PHOTO_TARGET_BYTES }) === true, '300KB stays original');
assert(keepShopProductPhotoOriginal({ size: SHOP_PHOTO_TARGET_BYTES - 1 }) === true, 'under 300KB stays original');
assert(keepShopProductPhotoOriginal({ size: SHOP_PHOTO_TARGET_BYTES + 1 }) === false, 'over 300KB is resized');
assert(keepShopProductPhotoOriginal(null) === false, 'missing file is not kept');

console.log('product-photo-resize.check.js passed');
