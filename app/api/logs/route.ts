import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/lib/admin-guard'
import { recordActivity } from '@/lib/db/activity'
import { parseLogFilters, parseNow, toQueryOptions } from '@/lib/log-filters'
import { LOG_HTML_SANITIZE } from '@/lib/text'
import { getLogs, createLog, bulkSoftDeleteLogs } from '@/lib/db/logs'
import { logSchema, bulkDeleteSchema } from '@/lib/validation'
import sanitizeHtml from 'sanitize-html'

// GET /api/logs - Fetch logs with filters
export async function GET(request: NextRequest) {
  try {
    const guard = await requireUser()
    if ('response' in guard) return guard.response
    const { session } = guard

    const { searchParams } = new URL(request.url)
    const filters = parseLogFilters(searchParams)
    const result = await getLogs(toQueryOptions(filters, session.user.id, parseNow(searchParams)))

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error fetching logs:', error)
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Failed to fetch logs' },
      { status: 500 }
    )
  }
}

// POST /api/logs - Create a new log
export async function POST(request: NextRequest) {
  try {
    const guard = await requireUser()
    if ('response' in guard) return guard.response
    const { session } = guard

    const body = await request.json()

    const result = logSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: result.error.issues[0].message },
        { status: 400 }
      )
    }

    const { title, entry_type, date, todos, description, deadline } = result.data

    const sanitizedDescription = description ? sanitizeHtml(description, LOG_HTML_SANITIZE) : null

    const log = await createLog({
      userId: session.user.id,
      title,
      entryType: entry_type,
      date,
      todos: todos ?? null,
      description: sanitizedDescription,
      deadline: deadline ?? null,
    })

    await recordActivity(session.user.id, 'log_created')
    return NextResponse.json(log, { status: 201 })
  } catch (error) {
    console.error('Error creating log:', error)
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Failed to create log' },
      { status: 500 }
    )
  }
}

// DELETE /api/logs - Bulk soft delete
export async function DELETE(request: NextRequest) {
  try {
    const guard = await requireUser()
    if ('response' in guard) return guard.response
    const { session } = guard

    const body = await request.json()

    const result = bulkDeleteSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: result.error.issues[0].message },
        { status: 400 }
      )
    }

    const deletedCount = await bulkSoftDeleteLogs(result.data.ids, session.user.id)

    if (deletedCount > 0) await recordActivity(session.user.id, 'log_deleted', deletedCount)
    return NextResponse.json({ success: true, deletedCount })
  } catch (error) {
    console.error('Error bulk deleting logs:', error)
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Failed to delete logs' },
      { status: 500 }
    )
  }
}
