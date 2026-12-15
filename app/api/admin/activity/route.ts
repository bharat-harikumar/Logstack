import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/admin-guard'
import { listActivity } from '@/lib/db/activity'

const querySchema = z.object({
  before: z.iso.datetime().optional(),
  userId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
})

// GET /api/admin/activity?before=&userId=&limit=
export async function GET(request: NextRequest) {
  const g = await requireAdmin()
  if ('response' in g) return g.response
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0].message }, { status: 400 })
  }
  const { before, userId, limit } = parsed.data
  return NextResponse.json(await listActivity({ before: before ? new Date(before) : undefined, userId, limit }))
}
