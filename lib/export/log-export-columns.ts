import type { Log } from '@/lib/types'
import { ENTRY_TYPES } from '@/lib/constants'
import type { ExportCell, ExportColumn } from './build-export-excel'

/** A log as the export API returns it: `description` re-sanitized HTML, plus its plain text. */
export type ExportLog = Log & { description_text: string }

export const LOG_EXPORT_COLUMNS: ExportColumn[] = [
  { header: 'Date', width: 12, keepWhole: true },
  { header: 'Type', width: 16 },
  { header: 'Title', width: 40 },
  { header: 'Description', width: 60 },
  { header: 'Todos', width: 40 },
  { header: 'Deadline', width: 18, keepWhole: true },
  { header: 'Created', width: 18, keepWhole: true, hiddenByDefault: true },
  { header: 'Updated', width: 18, keepWhole: true, hiddenByDefault: true },
]

const typeLabel = (value: string) => ENTRY_TYPES.find((t) => t.value === value)?.label ?? value
const stamp = (iso: string | null) => (iso ? iso.replace('T', ' ').slice(0, 16) : null)

export const formatTodos = (todos: Log['todos']) =>
  (todos ?? []).map((t) => `${t.done ? '[x]' : '[ ]'} ${t.text}`).join('; ')

/** One row per log, in LOG_EXPORT_COLUMNS order. */
export function logsToRows(logs: ExportLog[]): ExportCell[][] {
  return logs.map((log) => [
    log.date,
    typeLabel(log.entry_type),
    log.title,
    log.description_text || null,
    formatTodos(log.todos) || null,
    stamp(log.deadline),
    stamp(log.created_at),
    stamp(log.updated_at),
  ])
}

export { typeLabel }
