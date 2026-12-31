'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

export default function StaffCaseView({ html, view }) {
  const rootRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    const root = rootRef.current;
    const controller = new AbortController();
    const { signal } = controller;
    // A newly saved draft can update the address before Next reloads the page props.
    const caseId = view === 'editor' ? new URLSearchParams(location.search).get('id') : '';
    root.innerHTML = html;
    import(/* webpackIgnore: true */ '/assets/staff-cases.js')
      .then(({ mountStaffCases }) => {
        if (!signal.aborted) return mountStaffCases(root, { view, id: caseId, signal });
      })
      .catch(() => {
        if (signal.aborted) return;
        const alert = document.createElement('p');
        alert.setAttribute('role', 'alert');
        alert.textContent = '시공사례 화면을 불러오지 못했습니다. 다시 열어 주세요.';
        root.replaceChildren(alert);
      });
    return () => {
      controller.abort();
      root.replaceChildren();
    };
  }, [html, view]);

  function navigate(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (link?.pathname !== '/staff/cases' && link?.pathname !== '/staff/cases/edit') return;
    event.preventDefault();
    router.push(link.pathname + link.search);
  }

  return <div className="staff-page staff-case-content" ref={rootRef} onClick={navigate} />;
}
