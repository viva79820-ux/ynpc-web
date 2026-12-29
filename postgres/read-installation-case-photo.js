import { readInstallationCasePhoto } from '../lib/installation-case-photo.js';

export function createReadPhoto(rootDirectory) {
  return function readPhoto(photoPath) {
    return readInstallationCasePhoto(photoPath, rootDirectory);
  };
}
