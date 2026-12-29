/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingExcludes: {
    '/*': ['./.auth-test/**/*'],
    'next-server': ['./.auth-test/**/*'],
  },
  outputFileTracingIncludes: {
    '/': ['./index.html'],
    '/cases': ['./index.html', './case-pages/cases.html'],
    '/cases/[id]': ['./index.html', './case-pages/case-detail.html'],
    '/staff/cases': ['./case-pages/staff-cases.html'],
    '/staff/cases/edit': ['./case-pages/staff-case-edit.html'],
    '/shop': ['./index.html'],
    '/login': ['./index.html'],
    '/signup': ['./index.html'],
    '/mypage': ['./index.html'],
    '/api/cases': ['./postgres/queries/public_installation_cases.sql'],
    '/api/cases/[id]': ['./postgres/queries/public_installation_cases.sql'],
    '/api/cases/[id]/photos/[index]': ['./postgres/queries/public_installation_cases.sql'],
  },
};

export default nextConfig;
