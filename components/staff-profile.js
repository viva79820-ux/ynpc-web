import { accountMenu } from '../lib/header-account';

export default function StaffProfile({ className }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: accountMenu({ staff: true }) }} />;
}
