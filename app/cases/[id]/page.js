import LegacyPage from '../../../components/legacy-page';
import { caseDocument } from '../../../lib/legacy-html';

export const metadata = {
  title: '시공사례 상세 | 영남컴퓨터',
};

export default async function CaseDetailPage() {
  const { body, bodyClass } = await caseDocument('case-detail', { publicChrome: true, currentCases: true });
  return <LegacyPage html={body} className={bodyClass} script="/assets/cases.js" module />;
}
