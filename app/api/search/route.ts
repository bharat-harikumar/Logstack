import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireUser } from '@/lib/admin-guard'
import { searchLogs } from '@/lib/db/logs'

const querySchema = z.object({
  q: z.string().trim().min(1, 'Type something to search').max(100),
  limit: z.coerce.number().int().min(1).max(50).default(8),
})

// GET /api/search?q=&limit= - searches only the signed-in user's logs
export async function GET(request: NextRequest) {
  const guard = await requireUser()
  if ('response' in guard) return guard.response
  const parsed = querySchema.safeParse({
    q: request.nextUrl.searchParams.get('q') ?? '',
    limit: request.nextUrl.searchParams.get('limit') ?? undefined,
  })
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0].message }, { status: 400 })
  }
  try {
    return NextResponse.json({ hits: await searchLogs(guard.session.user.id, parsed.data.q, parsed.data.limit) })
  } catch (error) {
    console.error('Error searching logs:', error)
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: 'Search failed' }, { status: 500 })
  }
}
