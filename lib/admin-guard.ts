import { getServerSession, type Session } from 'next-auth'
import { NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'

type Guard = Promise<{ session: Session } | { response: NextResponse }>

/**
 * Session check for API routes. getServerSession runs the jwt callback,
 * so a session revoked by an admin reset is caught here, not in the proxy.
 */
export async function requireUser(): Guard {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return { response: NextResponse.json({ error: 'UNAUTHORIZED', message: 'Please sign in' }, { status: 401 }) }
  }
  if (session.user.mustChangePassword) {
    return {
      response: NextResponse.json(
        { error: 'PASSWORD_CHANGE_REQUIRED', message: 'Change your temporary password first' },
        { status: 403 }
      ),
    }
  }
  return { session }
}

export async function requireAdmin(): Guard {
  const result = await requireUser()
  if ('response' in result) return result
  if (result.session.user.role !== 'admin') {
    return { response: NextResponse.json({ error: 'FORBIDDEN', message: 'Admins only' }, { status: 403 }) }
  }
  return result
}
