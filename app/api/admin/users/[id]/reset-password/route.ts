import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-guard'
import { setTempPassword } from '@/lib/db/admin-users'

// POST /api/admin/users/:id/reset-password - returns a one-time temporary password
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await requireAdmin()
  if ('response' in g) return g.response
  const { id } = await params
  if (id === g.session.user.id) {
    return NextResponse.json(
      { error: 'USE_SETTINGS', message: 'Change your own password in Settings' },
      { status: 400 }
    )
  }
  try {
    const tempPassword = await setTempPassword(id)
    if (!tempPassword) {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'User not found' }, { status: 404 })
    }
    return NextResponse.json({ tempPassword }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Error resetting password:', error)
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: 'Failed to reset password' }, { status: 500 })
  }
}
