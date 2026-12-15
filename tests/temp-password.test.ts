import { it, expect } from 'vitest'
import { generateTempPassword } from '@/lib/temp-password'

it('generateTempPassword is 14 chars and has none of 0 O 1 l I', () => {
  for (let i = 0; i < 200; i++) {
    const p = generateTempPassword()
    expect(p).toHaveLength(14)
    expect(p).not.toMatch(/[0O1lI]/)
  }
})
