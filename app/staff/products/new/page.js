import { requireStaffPage } from '../../../../lib/staff-page';
import StaffGate from '../../staff-gate';
import ProductForm from './product-form';

export const metadata = {
  title: '상품 등록 | 영남컴퓨터 판매관리',
};

export default async function StaffProductNewPage({ searchParams }) {
  const gate = await requireStaffPage();
  if (gate.kind !== 'ok') return <StaffGate kind={gate.kind} />;
  const params = await searchParams;
  const requestedId = typeof params?.id === 'string' ? params.id : '';
  return <ProductForm key={requestedId || 'new'} requestedId={requestedId} />;
}
