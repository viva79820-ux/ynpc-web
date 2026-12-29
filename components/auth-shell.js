import { connection } from 'next/server';
import LegacyScript from './legacy-script';
import { readHome, requestSiteChrome } from '../lib/legacy-html';
import { isAuthConfigured } from '../lib/auth-config';

export default async function AuthShell({ title, preparing, children, ready, after }) {
  await connection();
  const chrome = await requestSiteChrome(await readHome());
  const header = chrome.header.replaceAll('href="/#top"', 'href="/"');
  const configured = ready ?? isAuthConfigured();

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: chrome.icons + header }} />
      <main className="wrap auth-page">
        <h1>{title}</h1>
        {configured ? children : (
          <>
            <p className="lead">{preparing}</p>
            <a className="btn" href="tel:01047882336">전화 상담 010-4788-2336</a>
          </>
        )}
        {after}
      </main>
      <div dangerouslySetInnerHTML={{ __html: chrome.footer + chrome.phone }} />
      <LegacyScript src="/app.js" />
    </>
  );
}
