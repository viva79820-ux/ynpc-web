import LegacyScript from '../components/legacy-script';

export const metadata = {
  metadataBase: new URL('https://ynpc.kr'),
  icons: { icon: '/assets/icon.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" href="/assets/fonts/noto-sans-kr.css" />
        <link rel="stylesheet" href="/style.css" />
        <link rel="stylesheet" href="/account-menu.css" />
      </head>
      <body>
        {children}
        <LegacyScript src="/account-menu.js" />
      </body>
    </html>
  );
}
