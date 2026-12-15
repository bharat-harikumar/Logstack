import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-guard'
import { listUsersForAdmin } from '@/lib/db/admin-users'

// GET /api/admin/users - every user with last login and log count
export async function GET() {
  const g = await requireAdmin()
  if ('response' in g) return g.response
  try {
    return NextResponse.json({ users: await listUsersForAdmin() })
  } catch (error) {
    console.error('Error listing users:', error)
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: 'Failed to load users' }, { status: 500 })
  }
}
