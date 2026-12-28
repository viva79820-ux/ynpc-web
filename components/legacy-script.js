'use client';

import { useEffect } from 'react';

export default function LegacyScript({ src, type = 'text/javascript' }) {
  useEffect(() => {
    const key = 'legacy:' + src;
    if (document.querySelector('script[data-legacy="' + key + '"]')) return;
    const script = document.createElement('script');
    script.src = src;
    script.dataset.legacy = key;
    if (type === 'module') script.type = 'module';
    document.body.appendChild(script);
  }, [src, type]);
  return null;
}
