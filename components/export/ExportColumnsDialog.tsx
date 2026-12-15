'use client'

import { Download, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { ExportColumn } from '@/lib/export/build-export-excel'
import { defaultColumnChoice } from '@/lib/export/export-columns'

/** Tick the columns the file should have, then download. Ported from Kurian's Data download dialog. */
export function ExportColumnsDialog({ title, columns, chosen, onChange, downloadLabel, busy, onDownload, onClose }: {
  title: string
  columns: ExportColumn[]
  chosen: boolean[]
  onChange: (chosen: boolean[]) => void
  downloadLabel: string
  busy: boolean
  onDownload: () => void
  onClose: () => void
}) {
  const count = chosen.filter(Boolean).length
  const defaults = defaultColumnChoice(columns)
  const isDefault = chosen.every((on, i) => on === defaults[i])
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          Ticked columns go in the file ({count} of {columns.length}). Your choice is kept on this device.
        </DialogDescription>
        <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
          {columns.map((c, i) => (
            <label key={c.header} className="flex min-h-11 items-center gap-3 text-sm text-foreground">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-[hsl(var(--accent))]"
                checked={chosen[i]}
                onChange={(e) => onChange(chosen.map((on, n) => (n === i ? e.target.checked : on)))}
              />
              {c.header}
            </label>
          ))}
        </div>
        {count === 0 && <p className="text-sm text-destructive">Tick at least one column</p>}
        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <Button variant="ghost" className="sm:mr-auto" disabled={isDefault || busy} onClick={() => onChange(defaults)}>
            Back to default columns
          </Button>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={onDownload} disabled={count === 0 || busy} className="gap-2">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {busy ? 'Preparing…' : downloadLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
