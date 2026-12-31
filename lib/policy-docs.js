import { readFile } from 'node:fs/promises';
import path from 'node:path';

const FILES = {
  terms: 'terms.json',
  privacy: 'privacy.json',
};

function text(value) {
  return String(value ?? '').trim();
}

export function hasEmptyItems(value) {
  return /\{[^{}]*\}|\[\s*확정\s*필요[^\]]*\]/.test(String(value ?? ''));
}

export function publishablePolicy(raw) {
  if (!raw || raw.approved !== true) return null;
  const version = text(raw.version);
  const effectiveDate = text(raw.effectiveDate);
  const body = text(raw.body);
  if (!version || !effectiveDate || !body) return null;
  if (hasEmptyItems(version) || hasEmptyItems(effectiveDate) || hasEmptyItems(body)) return null;
  return {
    version,
    effectiveDate,
    paragraphs: body.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean),
  };
}

export function policyDocPath(kind) {
  const filename = FILES[kind];
  if (!filename) return '';
  return path.join(process.cwd(), 'policy', filename);
}

export async function readPolicyDoc(kind) {
  const file = policyDocPath(kind);
  if (!file) return null;
  try {
    const raw = JSON.parse(await readFile(file, 'utf8'));
    return publishablePolicy(raw);
  } catch {
    return null;
  }
}
