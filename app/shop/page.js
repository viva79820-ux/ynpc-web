import LegacyPage from '../../components/legacy-page';
import { preparingDocument } from '../../lib/legacy-html';

export const metadata = {
  title: '쇼핑 준비 중 | 영남컴퓨터',
};

export default async function ShopPage() {
  const html = await preparingDocument('쇼핑', '쇼핑 기능은 준비하고 있습니다. 상품 문의는 전화로 안내해 드립니다.');
  return <LegacyPage html={html} script="/app.js" />;
}
