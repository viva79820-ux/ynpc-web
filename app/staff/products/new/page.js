import { getAuthPool } from '../../../../lib/auth-pool';
import { requireStaffPage } from '../../../../lib/staff-page';
import { getShopProductForStaff } from '../../../../postgres/get-shop-product-draft';
import { getShopSalesSettings } from '../../../../postgres/shop-sales-settings';
import StaffGate from '../../staff-gate';
import ProductForm from './product-form';
import { emptyProductSalesFields, productFieldsFromSalesSettings } from './sales-settings-defaults';

export const metadata = {
  title: '상품 등록 | 영남컴퓨터 판매관리',
};

async function productFormData(id) {
  const pool = getAuthPool();
  const query = pool.query.bind(pool);
  if (!id) {
    try {
      return { salesFields: productFieldsFromSalesSettings(await getShopSalesSettings(query)) };
    } catch {
      return { salesFields: emptyProductSalesFields() };
    }
  }
  try {
    return { product: await getShopProductForStaff(query, id) };
  } catch (error) {
    const message = error?.code === 'SHOP_DRAFT_INVALID' || error?.code === 'SHOP_DRAFT_NOT_FOUND'
      ? error.message
      : '상품을 불러오지 못했습니다.';
    return { loadError: message };
  }
}

export default async function StaffProductNewPage({ searchParams }) {
  const gate = await requireStaffPage();
  if (gate.kind !== 'ok') return <StaffGate kind={gate.kind} />;
  const params = await searchParams;
  const requestedId = typeof params?.id === 'string' ? params.id : '';
  const initial = await productFormData(requestedId);
  return <ProductForm key={requestedId || 'new'} requestedId={requestedId} {...initial} />;
}
