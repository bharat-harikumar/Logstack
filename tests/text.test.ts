import { describe, it, expect } from 'vitest'
import { escapeRegex, htmlToPlainText, buildSearchText } from '@/lib/text'

describe('text helpers', () => {
  it('escapeRegex escapes regex characters', () => {
    expect(escapeRegex('C++ (v2)')).toBe('C\\+\\+ \\(v2\\)')
    expect(() => new RegExp(escapeRegex('a[b*c?'))).not.toThrow()
  })
  it('htmlToPlainText strips tags and keeps words apart', () => {
    expect(htmlToPlainText('<p>a <strong>b</strong></p><ul><li>c</li></ul>')).toBe('a b c')
  })
  it('htmlToPlainText decodes entities', () => {
    expect(htmlToPlainText('<p>R&amp;D</p><p>next&nbsp;step &lt;3</p>')).toBe('R&D next step <3')
  })
  it('htmlToPlainText handles empty input', () => {
    expect(htmlToPlainText(null)).toBe('')
    expect(htmlToPlainText('<p></p>')).toBe('')
  })
  it('buildSearchText joins title, description and todos in lowercase', () => {
    expect(buildSearchText({ title: 'Fix API', description: '<p>JSON <em>bug</em></p>', todos: [{ text: 'Ship IT', done: false }] }))
      .toBe('fix api json bug ship it')
  })
})
