import { connection } from 'next/server';
import AuthShell from './auth-shell';
import { readPolicyDoc } from '../lib/policy-docs';
import '../app/terms/policy.css';

const TITLES = {
  terms: '이용약관',
  privacy: '개인정보 처리방침',
};

export default async function PolicyPage({ kind }) {
  await connection();
  const title = TITLES[kind];
  const doc = await readPolicyDoc(kind);
  if (!doc) {
    return (
      <AuthShell
        title={title + ' 준비 중'}
        preparing={title + ' 본문이 준비되지 않았습니다.'}
        ready={false}
      />
    );
  }

  return (
    <AuthShell title={title} preparing={title + ' 본문이 준비되지 않았습니다.'} ready>
      <p className="policy-meta">버전 {doc.version} · 시행일 {doc.effectiveDate}</p>
      <div className="policy-body">
        {doc.paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
    </AuthShell>
  );
}
