import { getAuthPool } from '../../../lib/auth-pool';
import { requireStaffPage } from '../../../lib/staff-page';
import { getShopSalesSettings } from '../../../postgres/shop-sales-settings';
import StaffGate from '../staff-gate';
import StaffShell from '../staff-shell';
import SalesSettingsForm from './sales-settings-form';

export const metadata = {
  title: '판매 기준 | 영남컴퓨터 판매관리',
};

export default async function StaffSalesSettingsPage() {
  const gate = await requireStaffPage();
  if (gate.kind !== 'ok') return <StaffGate kind={gate.kind} />;
  const pool = getAuthPool();
  const settings = await getShopSalesSettings(pool.query.bind(pool)).catch(() => null);
  return (
    <StaffShell current="sales" title="판매 기준">
      <SalesSettingsForm settings={settings} />
    </StaffShell>
  );
}
