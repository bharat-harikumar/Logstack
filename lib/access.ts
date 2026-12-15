export type AccessToken = { role: 'admin' | 'user'; mustChangePassword: boolean } | null

export type AccessDecision = 'allow' | 'login' | 'change-password' | 'password-change-required-json' | 'dashboard'

const isApi = (p: string) => p.startsWith('/api/')
const isAuthApi = (p: string) => p.startsWith('/api/auth/')
const needsLogin = (p: string) => p.startsWith('/dashboard') || p === '/change-password'

/** Access rules the proxy applies to a request, from the session cookie alone. */
export function decideAccess(pathname: string, token: AccessToken): AccessDecision {
  if (!token) {
    // API routes answer 401 JSON themselves; a redirect would hand fetch() an HTML page.
    return needsLogin(pathname) ? 'login' : 'allow'
  }
  if (token.mustChangePassword && pathname !== '/change-password' && !isAuthApi(pathname)) {
    if (isApi(pathname)) return 'password-change-required-json'
    if (needsLogin(pathname)) return 'change-password'
    return 'allow'
  }
  if (pathname.startsWith('/dashboard/admin') && token.role !== 'admin') return 'dashboard'
  return 'allow'
}
