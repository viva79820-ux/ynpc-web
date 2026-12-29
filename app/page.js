import LegacyPage from '../components/legacy-page';
import { applyPolicyFooter, homeBody, homeJsonLd, readHome } from '../lib/legacy-html';
import { applyAccountHeader } from '../lib/session-page';

export const metadata = {
  title: '영남컴퓨터 | 대구·경북 컴퓨터·프린터 출장 수리',
  description: '대구·경북 컴퓨터, 노트북, 프린터 출장 점검과 방문 수거. 조립 PC와 중고 매입, 기업 전산 관리, CCTV와 방송 장비 설치 상담 010-4788-2336.',
  alternates: { canonical: 'https://ynpc.kr/' },
  openGraph: {
    title: '영남컴퓨터 | 대구·경북 컴퓨터·프린터 출장 수리',
    description: '방문 점검부터 수거, 수리 후 전달까지 도와드립니다. 전화 상담 010-4788-2336',
    type: 'website',
    url: 'https://ynpc.kr/',
    images: ['https://ynpc.kr/assets/repair.webp'],
  },
};

export default async function HomePage() {
  const html = await readHome();
  return (
    <>
      <link rel="preload" href="/assets/repair.webp" as="image" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: homeJsonLd(html) }} />
      <LegacyPage html={await applyPolicyFooter(await applyAccountHeader(homeBody(html)))} script="/app.js" />
    </>
  );
}
