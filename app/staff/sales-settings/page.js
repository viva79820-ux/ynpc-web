import { requireStaffPage } from '../../../lib/staff-page';
import StaffGate from '../staff-gate';
import SalesSettingsForm from './sales-settings-form';

export const metadata = {
  title: '판매 기준 | 영남컴퓨터 판매관리',
};

export default async function StaffSalesSettingsPage() {
  const gate = await requireStaffPage();
  if (gate.kind !== 'ok') return <StaffGate kind={gate.kind} />;
  return <SalesSettingsForm />;
}
