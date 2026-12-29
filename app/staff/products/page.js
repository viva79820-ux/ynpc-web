import StaffShell from '../staff-shell';
import ProductList from './_list/product-list';

export const metadata = {
  title: '상품 목록 | 영남컴퓨터 판매관리',
  robots: { index: false, follow: false },
};

export default function StaffProductsPage() {
  return (
    <StaffShell current="products" title="상품 목록">
      <ProductList />
    </StaffShell>
  );
}
