import { NextRequest, NextResponse } from 'next/server'
import sanitizeHtml from 'sanitize-html'
import { z } from 'zod'
import { requireUser } from '@/lib/admin-guard'
import { EXPORT_CAP, getLogsForExport } from '@/lib/db/logs'
import { parseLogFilters, toQueryOptions } from '@/lib/log-filters'
import { LOG_HTML_SANITIZE, htmlToPlainText } from '@/lib/text'

const bodySchema = z.object({
  /** The logs page's URL query, e.g. "types=win&deadline=overdue". */
  query: z.string().max(2000),
  ids: z.array(z.string().max(24)).max(EXPORT_CAP).optional(),
  now: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).optional(),
  offset: z.number().int().min(0).max(EXPORT_CAP).default(0),
})

// POST /api/logs/export - one page (EXPORT_PAGE) of the matching or selected logs; the browser asks for
// pages until it has them all (up to EXPORT_CAP), then builds the file.
// POST, because a long list of selected ids doesn't fit in a URL.
export async function POST(request: NextRequest) {
  const guard = await requireUser()
  if ('response' in guard) return guard.response
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0].message }, { status: 400 })
  }
  try {
    const { query, ids, now, offset } = parsed.data
    const filters = parseLogFilters(new URLSearchParams(query))
    const options = { ...toQueryOptions(filters, guard.session.user.id, now), limit: undefined, offset: undefined }
    const { logs, total } = await getLogsForExport(options, ids, offset)
    return NextResponse.json({
      logs: logs.map((log) => {
        const description = log.description ? sanitizeHtml(log.description, LOG_HTML_SANITIZE) : null
        return { ...log, description, description_text: htmlToPlainText(description) }
      }),
      total,
      capped: total > EXPORT_CAP,
    })
  } catch (error) {
    console.error('Error exporting logs:', error)
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: 'Export failed' }, { status: 500 })
  }
}
