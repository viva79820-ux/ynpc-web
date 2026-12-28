export const metadata = {
  robots: { index: false, follow: false },
};

export default function StaffCasesLayout({ children }) {
  return (
    <>
      <link rel="stylesheet" href="/assets/case-layout.css" />
      {children}
    </>
  );
}
