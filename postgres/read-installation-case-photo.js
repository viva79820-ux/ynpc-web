import { lstat, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';

const isPhotoPath = (value) => /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(value || '');

function isInsideRoot(rootReal, targetReal) {
  const relative = path.relative(rootReal, targetReal);
  if (!relative || path.isAbsolute(relative)) return false;
  return relative.split(path.sep)[0] !== '..';
}

export function createReadPhoto(rootDirectory) {
  const root = path.resolve(String(rootDirectory || ''));

  return async function readPhoto(photoPath) {
    if (!isPhotoPath(photoPath)) return null;
    try {
      const rootReal = await realpath(root);
      const candidate = path.resolve(rootReal, photoPath);
      if (!isInsideRoot(rootReal, candidate)) return null;
      const fileReal = await realpath(candidate);
      if (!isInsideRoot(rootReal, fileReal)) return null;
      const info = await lstat(fileReal);
      if (!info.isFile()) return null;
      const bytes = await readFile(fileReal);
      return bytes.byteLength ? new Uint8Array(bytes) : null;
    } catch {
      return null;
    }
  };
}
