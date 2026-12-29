import ProductForm from './product-form';

export const metadata = {
  title: '상품 등록 | 영남컴퓨터 판매관리',
};

export default async function StaffProductNewPage({ searchParams }) {
  const params = await searchParams;
  const requestedId = typeof params?.id === 'string' ? params.id : '';
  return <ProductForm requestedId={requestedId} />;
}
