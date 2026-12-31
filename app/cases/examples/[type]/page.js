import { notFound } from 'next/navigation';
import { exampleImagePath, installationExamples } from '../../../../case-src/examples';
import LegacyScript from '../../../../components/legacy-script';
import { readHome, requestSiteChrome } from '../../../../lib/legacy-html';

export async function generateMetadata({ params }) {
  const { type } = await params;
  const example = installationExamples.find((item) => item.id === type);
  return { title: (example?.title || '설치 구성 예시') + ' | 영남컴퓨터' };
}

export default async function InstallationExamplePage({ params }) {
  const { type } = await params;
  const example = installationExamples.find((item) => item.id === type);
  if (!example) notFound();

  const chrome = await requestSiteChrome(await readHome(), { currentCases: true });

  return (
    <div className="case-page">
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.icons + chrome.header }} />
      <main>
        <div className="case-banner soft">
          <div className="story-wrap">
            <p className="crumb"><a href="/cases">시공사례</a><span aria-hidden="true">›</span>설치 구성 예시</p>
            <h1>{example.title}</h1>
            <p className="case-meta">AI 생성 이미지로 보는 설치 구성 예시</p>
          </div>
        </div>
        <div className="story-wrap story-content">
          <img className="case-example-image" src={exampleImagePath(type)} alt={example.imageAlt} width={1000} height={750} />
          <section className="story-section">
            <h2>{example.summary}</h2>
            <p>{example.details}</p>
          </section>
          <div className="story-actions">
            <a href="/cases" className="btn secondary">목록으로</a>
            <a className="btn" href="tel:01047882336">설치 상담</a>
          </div>
        </div>
      </main>
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: chrome.footer + chrome.phone }} />
      <LegacyScript src="/app.js" />
    </div>
  );
}
