import StaffCasePage from '../staff-case-page';

export const metadata = {
  title: '시공사례 등록·수정 | 영남컴퓨터',
};

export default async function StaffCaseEditPage({ searchParams }) {
  const { id } = await searchParams;
  return <StaffCasePage view="editor" id={typeof id === 'string' ? id : ''} />;
}
