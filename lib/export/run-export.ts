import { format } from 'date-fns'
import { localNow } from '@/lib/log-filters'
import type { ExportLog } from './log-export-columns'

export type ExportFormat = 'xlsx' | 'pdf' | 'doc' | 'csv' | 'json'

export const FORMAT_LABEL: Record<ExportFormat, string> = {
  xlsx: 'Excel (.xlsx)',
  pdf: 'PDF',
  doc: 'Word (.doc)',
  csv: 'CSV',
  json: 'JSON',
}

const EXPORT_CAP = 5000

/** Fetches the logs to export, page by page: everything matching `query`, or only `ids`, up to 5,000. */
export async function fetchExportLogs(query: string, ids?: string[]) {
  const now = localNow()
  const logs: ExportLog[] = []
  let total = 0
  do {
    const res = await fetch('/api/logs/export', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query, ids, now, offset: logs.length }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(body.message || 'Export failed')
    total = body.total
    if (!body.logs.length) break
    logs.push(...body.logs)
  } while (logs.length < Math.min(total, EXPORT_CAP))
  return { logs: logs.slice(0, EXPORT_CAP), total, capped: total > EXPORT_CAP }
}

/**
 * Builds the file in the browser and downloads it. Each format's library is
 * loaded only here, so none of them weigh on the logs page itself.
 */
export async function downloadLogs(fmt: ExportFormat, logs: ExportLog[], chosen: boolean[]) {
  const [{ downloadFile }, { LOG_EXPORT_COLUMNS, logsToRows }, { pickColumns }] = await Promise.all([
    import('./build-export-excel'),
    import('./log-export-columns'),
    import('./export-columns'),
  ])
  const stamp = format(new Date(), 'yyyyMMdd')
  const name = `logstack-logs-${stamp}.${fmt}`
  const title = `LogStack logs · exported ${format(new Date(), 'd MMM yyyy')}`
  const picked = pickColumns(LOG_EXPORT_COLUMNS, logsToRows(logs), undefined, chosen)

  if (fmt === 'json') {
    // description_text is a helper for the other formats; JSON keeps the stored fields only.
    const json = JSON.stringify(logs, (key, value) => (key === 'description_text' ? undefined : value), 2)
    downloadFile(name, new Blob([json], { type: 'application/json' }))
  } else if (fmt === 'csv') {
    const { buildExportCsv } = await import('./build-export-csv')
    // Byte-order mark so Excel opens UTF-8 text correctly.
    downloadFile(name, new Blob(['﻿', buildExportCsv(picked.columns, picked.rows)], { type: 'text/csv' }))
  } else if (fmt === 'xlsx') {
    const { buildExportExcel } = await import('./build-export-excel')
    downloadFile(name, await buildExportExcel(picked.columns, picked.rows))
  } else if (fmt === 'pdf') {
    const [{ buildExportPdf }, { loadPdfFonts }] = await Promise.all([import('./build-export-pdf'), import('./pdf-fonts')])
    const blob = await buildExportPdf(
      { title, footer: `${logs.length} logs`, orientation: 'landscape', columns: picked.columns, rows: picked.rows },
      await loadPdfFonts()
    )
    downloadFile(name, blob)
  } else {
    const { buildExportDoc } = await import('./build-export-doc')
    downloadFile(name, buildExportDoc(title, logs, chosen))
  }
}
