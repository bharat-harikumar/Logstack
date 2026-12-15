import { NextResponse } from 'next/server'
import { requireUser } from '@/lib/admin-guard'
import { getLogStats } from '@/lib/db/logs'

// GET /api/logs/stats - Aggregated dashboard stats (never limited to N records)
export async function GET() {
  try {
    const guard = await requireUser()
    if ('response' in guard) return guard.response
    const { session } = guard

    const stats = await getLogStats(session.user.id)
    return NextResponse.json(stats)
  } catch (error) {
    console.error('Error fetching log stats:', error)
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Failed to fetch stats' },
      { status: 500 }
    )
  }
}
