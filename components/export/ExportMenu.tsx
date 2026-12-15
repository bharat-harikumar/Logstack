'use client'

import { useState } from 'react'
import { ChevronDown, Download } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { LOG_EXPORT_COLUMNS } from '@/lib/export/log-export-columns'
import { readColumnChoice, saveColumnChoice } from '@/lib/export/export-columns'
import { FORMAT_LABEL, downloadLogs, fetchExportLogs, type ExportFormat } from '@/lib/export/run-export'
import { ExportColumnsDialog } from './ExportColumnsDialog'

const FORMATS: ExportFormat[] = ['xlsx', 'pdf', 'doc', 'csv', 'json']

/**
 * Export menu: every log matching `query` (the page's URL filters), or only `ids`
 * when rows are selected. JSON downloads at once; other formats ask for columns first.
 */
export function ExportMenu({ query, ids, label = 'Export', className }: { query: string; ids?: string[]; label?: string; className?: string }) {
  const [fmt, setFmt] = useState<ExportFormat | null>(null)
  const [chosen, setChosen] = useState<boolean[]>([])
  const [busy, setBusy] = useState(false)

  async function run(target: ExportFormat, columns: boolean[]) {
    setBusy(true)
    try {
      const { logs, total, capped } = await fetchExportLogs(query, ids)
      if (logs.length === 0) {
        toast.error('No logs to export')
        return
      }
      await downloadLogs(target, logs, columns)
      if (target !== 'json') saveColumnChoice('logs', LOG_EXPORT_COLUMNS, columns)
      toast.success(capped ? `First ${logs.length.toLocaleString()} of ${total.toLocaleString()} exported` : `${logs.length} log${logs.length === 1 ? '' : 's'} exported`)
      setFmt(null)
    } catch (error) {
      toast.error((error as Error).message || 'Export failed')
    } finally {
      setBusy(false)
    }
  }

  function pick(target: ExportFormat) {
    if (target === 'json') {
      void run('json', LOG_EXPORT_COLUMNS.map(() => true))
      return
    }
    setChosen(readColumnChoice('logs', LOG_EXPORT_COLUMNS))
    setFmt(target)
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className={`gap-2 ${className ?? ''}`} disabled={busy}>
            <Download className="h-4 w-4" aria-hidden />
            {label}
            <ChevronDown className="h-4 w-4 opacity-60" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {FORMATS.map((f) => (
            <DropdownMenuItem key={f} onSelect={() => pick(f)} className="cursor-pointer">
              {FORMAT_LABEL[f]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {fmt ? (
        <ExportColumnsDialog
          title={`Export as ${FORMAT_LABEL[fmt]}`}
          columns={LOG_EXPORT_COLUMNS}
          chosen={chosen}
          onChange={setChosen}
          downloadLabel={`Download ${FORMAT_LABEL[fmt]}`}
          busy={busy}
          onDownload={() => void run(fmt, chosen)}
          onClose={() => setFmt(null)}
        />
      ) : null}
    </>
  )
}
