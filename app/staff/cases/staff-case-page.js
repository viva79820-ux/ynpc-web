import { readCasePage } from '../../../lib/legacy-html';
import { requireStaffPage } from '../../../lib/staff-page';
import StaffGate from '../staff-gate';
import StaffShell from '../staff-shell';
import StaffCaseView from './staff-case-view';

export default async function StaffCasePage({ view, id = '' }) {
  const postgres = process.env.YNPC_CASES_SOURCE === 'postgres';
  if (postgres) {
    const gate = await requireStaffPage();
    if (gate.kind !== 'ok') return <StaffGate kind={gate.kind} />;
  }
  const html = await readCasePage(view === 'list' ? 'staff-cases' : 'staff-case-edit');
  return (
    <StaffShell current="cases" showProfile={postgres}>
      <StaffCaseView key={id} view={view} html={html} />
    </StaffShell>
  );
}
