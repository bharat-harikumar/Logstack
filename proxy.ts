import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'
import { decideAccess, type AccessToken } from '@/lib/access'
import type { JWT } from 'next-auth/jwt'

const toAccessToken = (token: JWT | null): AccessToken =>
  token ? { role: token.role ?? 'user', mustChangePassword: token.mustChangePassword ?? false } : null

export default withAuth(
  function proxy(req) {
    const decision = decideAccess(req.nextUrl.pathname, toAccessToken(req.nextauth.token))
    switch (decision) {
      case 'change-password':
        return NextResponse.redirect(new URL('/change-password', req.url))
      case 'password-change-required-json':
        return NextResponse.json(
          { error: 'PASSWORD_CHANGE_REQUIRED', message: 'Change your temporary password first' },
          { status: 403 }
        )
      case 'dashboard':
        return NextResponse.redirect(new URL('/dashboard', req.url))
      default:
        return NextResponse.next()
    }
  },
  {
    callbacks: {
      // Only 'login' sends the visitor to the sign-in page; every other outcome is handled above.
      authorized: ({ token, req }) => decideAccess(req.nextUrl.pathname, toAccessToken(token)) !== 'login',
    },
  }
)

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/change-password',
    '/api/logs/:path*',
    '/api/search',
    '/api/profile/:path*',
    '/api/admin/:path*',
  ],
}
