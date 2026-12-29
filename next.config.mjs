const POLICY_DOCS = ['./policy/terms.json', './policy/privacy.json'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    '/': ['./index.html', ...POLICY_DOCS],
    '/cases': ['./index.html', './case-pages/cases.html', ...POLICY_DOCS],
    '/cases/[id]': ['./index.html', './case-pages/case-detail.html', ...POLICY_DOCS],
    '/staff/cases': ['./case-pages/staff-cases.html'],
    '/staff/cases/edit': ['./case-pages/staff-case-edit.html'],
    '/shop': ['./index.html', ...POLICY_DOCS],
    '/shop/[id]': ['./index.html', ...POLICY_DOCS],
    '/login': ['./index.html', ...POLICY_DOCS],
    '/mypage': ['./index.html', ...POLICY_DOCS],
    '/forgot-password': ['./index.html', ...POLICY_DOCS],
    '/reset-password': ['./index.html', ...POLICY_DOCS],
    '/terms': ['./index.html', ...POLICY_DOCS],
    '/privacy': ['./index.html', ...POLICY_DOCS],
    '/signup': ['./index.html', ...POLICY_DOCS],
    '/api/auth/[...all]': POLICY_DOCS,
  },
};

export default nextConfig;
