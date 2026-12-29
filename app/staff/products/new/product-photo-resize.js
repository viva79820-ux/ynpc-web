export const SHOP_PHOTO_TARGET_BYTES = 300 * 1024;

const RESIZE_ERROR = '사진을 줄이지 못했습니다.';

export function keepShopProductPhotoOriginal(file) {
  return Boolean(file) && typeof file.size === 'number' && file.size <= SHOP_PHOTO_TARGET_BYTES;
}

function resizeError() {
  const error = new Error(RESIZE_ERROR);
  error.code = 'SHOP_PHOTO_RESIZE';
  return error;
}

function outputType(file) {
  if (file?.type === 'image/png') return 'image/png';
  if (file?.type === 'image/webp') return 'image/webp';
  return 'image/jpeg';
}

function outputName(file, type) {
  const base = String(file?.name || 'photo').replace(/\.[^.]+$/, '') || 'photo';
  if (type === 'image/png') return `${base}.png`;
  if (type === 'image/webp') return `${base}.webp`;
  return `${base}.jpg`;
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob || !blob.size) {
          reject(resizeError());
          return;
        }
        resolve(blob);
      },
      type,
      quality,
    );
  });
}

async function decodePhoto(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    try {
      return await createImageBitmap(file);
    } catch {
      throw resizeError();
    }
  }
}

export async function resizeShopProductPhoto(file) {
  if (!file) throw resizeError();
  if (keepShopProductPhotoOriginal(file)) return file;

  const bitmap = await decodePhoto(file);
  try {
    const type = outputType(file);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw resizeError();

    const startScale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height, 1));
    let width = Math.max(1, Math.round(bitmap.width * startScale));
    let height = Math.max(1, Math.round(bitmap.height * startScale));
    let quality = type === 'image/png' ? undefined : 0.82;

    for (let attempt = 0; attempt < 20; attempt += 1) {
      canvas.width = width;
      canvas.height = height;
      context.drawImage(bitmap, 0, 0, width, height);
      const blob = await canvasToBlob(canvas, type, quality);
      if (blob.size <= SHOP_PHOTO_TARGET_BYTES) {
        return new File([blob], outputName(file, type), { type, lastModified: Date.now() });
      }
      if (type !== 'image/png' && quality > 0.52) {
        quality = Math.max(0.52, Number((quality - 0.1).toFixed(2)));
      } else if (width > 32 || height > 32) {
        width = Math.max(1, Math.round(width * 0.8));
        height = Math.max(1, Math.round(height * 0.8));
        quality = type === 'image/png' ? undefined : 0.78;
      } else {
        break;
      }
    }
    throw resizeError();
  } finally {
    bitmap.close();
  }
}
