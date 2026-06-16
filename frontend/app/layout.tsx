import './globals.css'

export const metadata = {
  title: 'EstateSpace AI',
  description: 'Real-time rental and vacant space discovery platform'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
