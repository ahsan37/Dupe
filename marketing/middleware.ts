import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Let the marketing homepage and Next internals pass through
  if (
    pathname === '/' ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/app') 
  ) {
    return NextResponse.next()
  }

  // Allow all direct file requests (assets in public, etc.)
  if (pathname.includes('.')) {
    return NextResponse.next()
  }

  // Everything else should be handled by the SPA (React Router) at /app
  return NextResponse.rewrite(new URL('/app/index.html', request.url))
}

export const config = {
  // Match all paths; filtering is handled in code above
  matcher: ['/:path*'],
}


