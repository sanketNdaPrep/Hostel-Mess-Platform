export const metadata = {
  title: 'Hostel Mess Platform',
  description: 'Meal ledger and discovery platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
