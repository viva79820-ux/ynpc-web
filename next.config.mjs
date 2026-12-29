const POLICY_DOCS = ['./policy/terms.json', './policy/privacy.json'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    '/': ['./index.html'],
    '/cases': ['./index.html', './case-pages/cases.html'],
    '/cases/[id]': ['./index.html', './case-pages/case-detail.html'],
    '/staff/cases': ['./case-pages/staff-cases.html'],
    '/staff/cases/edit': ['./case-pages/staff-case-edit.html'],
    '/shop': ['./index.html'],
    '/login': ['./index.html'],
    '/terms': ['./index.html', ...POLICY_DOCS],
    '/privacy': ['./index.html', ...POLICY_DOCS],
    '/signup': ['./index.html', ...POLICY_DOCS],
    '/api/auth/[...all]': POLICY_DOCS,
  },
};

export default nextConfig;
