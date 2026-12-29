/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    '/': ['./index.html'],
    '/cases': ['./index.html', './case-pages/cases.html'],
    '/cases/[id]': ['./index.html', './case-pages/case-detail.html'],
    '/staff/cases': ['./case-pages/staff-cases.html'],
    '/staff/cases/edit': ['./case-pages/staff-case-edit.html'],
    '/shop': ['./index.html'],
    '/shop/[id]': ['./index.html'],
    '/login': ['./index.html'],
    '/signup': ['./index.html'],
  },
};

export default nextConfig;
