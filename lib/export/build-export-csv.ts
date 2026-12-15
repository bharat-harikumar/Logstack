import type { ExportCell, ExportColumn } from './build-export-excel'

const quote = (v: ExportCell) => `"${(v === null ? '' : String(v)).replace(/"/g, '""')}"`

/** CSV with every cell quoted, so commas, quotes and line breaks in text survive. */
export function buildExportCsv(columns: ExportColumn[], rows: ExportCell[][]): string {
  return [columns.map((c) => quote(c.header)).join(','), ...rows.map((r) => columns.map((_, i) => quote(r[i] ?? null)).join(','))].join('\r\n')
}
