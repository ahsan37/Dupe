import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Dupe',
  description: 'Welcome to Dupe - Your intelligent knowledge web',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}


