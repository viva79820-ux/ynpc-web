import LegacyPage from '../../../../components/legacy-page';
import { caseDocument } from '../../../../lib/legacy-html';

export const metadata = {
  title: '시공사례 등록·수정 | 영남컴퓨터',
};

export default async function StaffCaseEditPage() {
  const { body, bodyClass } = await caseDocument('staff-case-edit');
  return <LegacyPage html={body} className={bodyClass} script="/assets/staff-cases.js" module />;
}
