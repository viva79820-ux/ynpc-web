import { requireStaffPage } from '../../../lib/staff-page';
import StaffGate from '../staff-gate';

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function StaffCasesLayout({ children }) {
  if (process.env.YNPC_CASES_SOURCE === 'postgres') {
    const gate = await requireStaffPage();
    if (gate.kind !== 'ok') return <StaffGate kind={gate.kind} />;
  }
  return (
    <>
      <link rel="stylesheet" href="/assets/case-layout.css" />
      {children}
    </>
  );
}
