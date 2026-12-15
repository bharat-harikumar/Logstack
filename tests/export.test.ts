// @vitest-environment node
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PDFDocument, PDFPage } from 'pdf-lib'
import { readSheet } from 'read-excel-file/node'
import { buildExportExcel, type ExportColumn } from '@/lib/export/build-export-excel'
import { buildExportPdf } from '@/lib/export/build-export-pdf'
import { choiceFromSaved, defaultColumnChoice, pickColumns } from '@/lib/export/export-columns'
import { LOG_EXPORT_COLUMNS, logsToRows, type ExportLog } from '@/lib/export/log-export-columns'
import { buildExportDoc } from '@/lib/export/build-export-doc'
import { buildExportCsv } from '@/lib/export/build-export-csv'

const fonts = { regular: readFileSync('public/fonts/pdf/NotoSans-Regular.ttf'), semibold: readFileSync('public/fonts/pdf/NotoSans-SemiBold.ttf') }
const log = (n: number, over: Partial<ExportLog> = {}): ExportLog => ({
  id: String(n), user_id: 'u', date: '2026-12-10', entry_type: 'win', title: `Shipped release ${n}`,
  todos: [{ text: 'write notes', done: true }, { text: 'tell team', done: false }],
  description: '<p>Fixed <strong>R&amp;D</strong> bug</p>', description_text: 'Fixed R&D bug',
  deadline: '2026-12-20T10:00', deleted_at: null, created_at: '2026-12-10T08:00:00.000Z', updated_at: '2026-12-11T09:30:00.000Z', ...over,
})
const headers = (columns: ExportColumn[]) => columns.map((c) => c.header)
afterEach(() => vi.restoreAllMocks())

describe('log export rows', () => {
  it('uses plain description text and formats todos', () => {
    const [row] = logsToRows([log(1)])
    expect(headers(LOG_EXPORT_COLUMNS)).toEqual(['Date', 'Type', 'Title', 'Description', 'Todos', 'Deadline', 'Created', 'Updated'])
    expect(row[1]).toBe('Win / Achievement')
    expect(row[3]).toBe('Fixed R&D bug')
    // Plain marks: the PDF font subset has no ☐/☑ glyphs
    expect(row[4]).toBe('[x] write notes; [ ] tell team')
    expect(row[5]).toBe('2026-12-20 10:00')
  })

  it('Created and Updated start unticked; everything else ticked', () => {
    const chosen = defaultColumnChoice(LOG_EXPORT_COLUMNS)
    expect(headers(LOG_EXPORT_COLUMNS.filter((_, i) => !chosen[i]))).toEqual(['Created', 'Updated'])
  })

  it('pickColumns keeps only chosen columns, in order, in every row (Kurian)', () => {
    const columns: ExportColumn[] = [{ header: 'A', width: 1 }, { header: 'B', width: 1 }, { header: 'C', width: 1 }]
    const picked = pickColumns(columns, [['a1', 'b1', 'c1'], ['a2', 'b2', 'c2']], undefined, [true, false, true])
    expect(headers(picked.columns)).toEqual(['A', 'C'])
    expect(picked.rows).toEqual([['a1', 'c1'], ['a2', 'c2']])
  })

  it('a saved choice with nothing ticked falls back to the defaults (Kurian)', () => {
    expect(choiceFromSaved(LOG_EXPORT_COLUMNS, Object.fromEntries(LOG_EXPORT_COLUMNS.map((c) => [c.header, false])))).toEqual(defaultColumnChoice(LOG_EXPORT_COLUMNS))
  })
})

describe('file builders', () => {
  it('Excel keeps text as text and writes formula-like titles literally', async () => {
    const picked = pickColumns(LOG_EXPORT_COLUMNS, logsToRows([log(1, { title: '=SUM(A1)' })]), undefined, defaultColumnChoice(LOG_EXPORT_COLUMNS))
    const blob = await buildExportExcel(picked.columns, picked.rows)
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    const sheet = await readSheet(Buffer.from(await blob.arrayBuffer()))
    expect(sheet[0]).toEqual(['Date', 'Type', 'Title', 'Description', 'Todos', 'Deadline'])
    expect(sheet[1][2]).toBe('=SUM(A1)')
  })

  it('PDF repeats the header on every page and numbers the pages', async () => {
    const draw = vi.spyOn(PDFPage.prototype, 'drawText')
    const picked = pickColumns(LOG_EXPORT_COLUMNS, logsToRows(Array.from({ length: 120 }, (_, i) => log(i))), undefined, defaultColumnChoice(LOG_EXPORT_COLUMNS))
    const blob = await buildExportPdf({ title: 'LogStack logs', footer: 'Exported 15 Dec 2026', orientation: 'landscape', columns: picked.columns, rows: picked.rows }, fonts)
    expect(new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).slice(0, 5))).toBe('%PDF-')
    const pages = (await PDFDocument.load(await blob.arrayBuffer())).getPageCount()
    const texts = draw.mock.calls.map(([t]) => t)
    expect(pages).toBeGreaterThan(1)
    expect(texts.filter((t) => t === 'Deadline')).toHaveLength(pages)
    expect(texts).toContain(`Page ${pages} of ${pages}`)
  })

  it('Word doc has every title, escapes titles, and keeps description formatting', async () => {
    const blob = buildExportDoc('LogStack logs', [log(1), log(2, { title: 'a <b> & c' })], defaultColumnChoice(LOG_EXPORT_COLUMNS))
    expect(blob.type).toBe('application/msword')
    const html = await blob.text()
    expect(html).toContain('Shipped release 1')
    expect(html).toContain('a &lt;b&gt; &amp; c')
    expect(html).toContain('<strong>R&amp;D</strong>')
    expect(html).toContain('tell team')
  })

  it('Word doc leaves out unticked columns', async () => {
    const chosen = LOG_EXPORT_COLUMNS.map((c) => c.header !== 'Todos' && c.header !== 'Description')
    const html = await buildExportDoc('x', [log(1)], chosen).text()
    expect(html).not.toContain('tell team')
    expect(html).not.toContain('R&amp;D')
  })

  it('CSV quotes every cell and doubles inner quotes', () => {
    const csv = buildExportCsv([{ header: 'Title', width: 1 }, { header: 'Note', width: 1 }], [['say "hi", ok', null]])
    expect(csv).toBe('"Title","Note"\r\n"say ""hi"", ok",""')
  })
})
