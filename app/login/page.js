import LegacyPage from '../../components/legacy-page';
import { preparingDocument } from '../../lib/legacy-html';

export const metadata = {
  title: '로그인 준비 중 | 영남컴퓨터',
};

export default async function LoginPage() {
  const html = await preparingDocument('로그인', '로그인 기능은 준비하고 있습니다.');
  return <LegacyPage html={html} script="/app.js" />;
}
