import LegacyPage from '../../../components/legacy-page';
import { caseDocument } from '../../../lib/legacy-html';

export const metadata = {
  title: '시공사례 관리 | 영남컴퓨터',
};

export default async function StaffCasesPage() {
  const { body, bodyClass } = await caseDocument('staff-cases');
  return <LegacyPage html={body} className={bodyClass} script="/assets/staff-cases.js" module />;
}
