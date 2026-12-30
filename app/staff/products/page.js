import { getAuthPool } from '../../../lib/auth-pool';
import { requireStaffPage } from '../../../lib/staff-page';
import { listShopProducts } from '../../../postgres/list-shop-products';
import StaffGate from '../staff-gate';
import StaffShell from '../staff-shell';
import ProductList from './_list/product-list';

export const metadata = {
  title: '상품 목록 | 영남컴퓨터 판매관리',
  robots: { index: false, follow: false },
};

export default async function StaffProductsPage() {
  const gate = await requireStaffPage();
  if (gate.kind !== 'ok') return <StaffGate kind={gate.kind} />;
  const pool = getAuthPool();
  const products = await listShopProducts(pool.query.bind(pool)).catch(() => null);
  return (
    <StaffShell current="products" title="상품 목록">
      <ProductList initialProducts={products} />
    </StaffShell>
  );
}
