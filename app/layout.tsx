import './globals.css'

export const metadata = {
  title: 'Hostel Mess Platform',
  description: 'Discover mess services and manage meals with a verified meal ledger.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}