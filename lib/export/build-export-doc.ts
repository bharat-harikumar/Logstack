import { LOG_EXPORT_COLUMNS, formatTodos, typeLabel, type ExportLog } from './log-export-columns'

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * Logs as a Word document: HTML that Word and Google Docs open as a .doc, keeping
 * the description's bold, lists and links. `description` comes from the export API,
 * which re-sanitizes it; everything else is escaped here.
 */
export function buildExportDoc(title: string, logs: ExportLog[], chosen: boolean[]): Blob {
  const on = (header: string) => chosen[LOG_EXPORT_COLUMNS.findIndex((c) => c.header === header)] !== false
  const sections = logs.map((log) => {
    const heading = [on('Date') && log.date, on('Type') && typeLabel(log.entry_type), on('Title') && log.title]
      .filter(Boolean)
      .join(' · ')
    const meta = [
      on('Deadline') && log.deadline && `Deadline: ${log.deadline.replace('T', ' ')}`,
      on('Created') && `Created: ${log.created_at.slice(0, 16).replace('T', ' ')}`,
      on('Updated') && `Updated: ${log.updated_at.slice(0, 16).replace('T', ' ')}`,
    ].filter(Boolean)
    const todos = on('Todos') && log.todos?.length
      ? `<ul>${log.todos.map((t) => `<li>${escapeHtml(formatTodos([t]))}</li>`).join('')}</ul>`
      : ''
    return [
      '<section>',
      `<h2>${escapeHtml(heading)}</h2>`,
      meta.length ? `<p class="meta">${escapeHtml(meta.join(' · '))}</p>` : '',
      on('Description') && log.description ? log.description : '',
      todos,
      '</section>',
    ].join('\n')
  })
  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt}h1{font-size:18pt}h2{font-size:13pt;margin:18pt 0 4pt}.meta{color:#555;font-size:9pt}</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
${sections.join('\n')}
</body>
</html>`
  // A byte-order mark so Word reads the file as UTF-8.
  return new Blob(['﻿', html], { type: 'application/msword' })
}
