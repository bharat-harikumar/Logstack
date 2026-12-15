import sanitizeHtml from 'sanitize-html'

/** The HTML a log description may contain. Used when saving and when exporting to Word. */
export const LOG_HTML_SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'blockquote', 'code', 'pre'],
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  transformTags: { a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }) },
}

/** Makes user text safe to use inside a RegExp / Mongo $regex. */
export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' }

/** Visible text of an HTML description, with block ends turned into spaces so words don't join. */
export function htmlToPlainText(html: string | null | undefined): string {
  if (!html) return ''
  const spaced = html.replace(/<(br|\/p|\/li|\/h[1-6]|\/blockquote|\/pre)\s*\/?>/gi, ' $&')
  const text = sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} })
  return text
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m])
    .replace(/\s+/g, ' ')
    .trim()
}

/** Lowercase text that log search matches against: title, description text and todos. */
export function buildSearchText(log: {
  title: string
  description?: string | null
  todos?: { text: string; done?: boolean }[] | null
}): string {
  return [log.title, htmlToPlainText(log.description), ...(log.todos ?? []).map((t) => t.text)]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}
