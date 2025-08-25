import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Dupe',
  description: 'Welcome to Dupe - Your intelligent duplicate detection platform',
  icons: {
    // Prioritize larger sizes - default to 2 sizes larger than typical
    icon: [
      { url: '/favicon-192x192.png', type: 'image/png', sizes: '192x192' },
      { url: '/favicon-128x128.png', type: 'image/png', sizes: '128x128' },
      { url: '/favicon-96x96.png', type: 'image/png', sizes: '96x96' },
      { url: '/favicon-64x64.png', type: 'image/png', sizes: '64x64' },
      { url: '/favicon-48x48.png', type: 'image/png', sizes: '48x48' },
      { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
      { url: '/favicon.ico', type: 'image/x-icon' },
    ],
    // Use largest size for Apple devices
    apple: '/favicon-192x192.png',
    // Use largest size for shortcut icons
    shortcut: '/favicon-192x192.png',
  },
  manifest: '/site.webmanifest',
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