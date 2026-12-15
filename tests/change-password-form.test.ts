import { describe, expect, it } from 'vitest'
import { changePasswordCopy, validateChangePassword } from '@/app/change-password/changePasswordForm'

describe('changePasswordCopy', () => {
  it('keeps the forced-change wording and offers no way back', () => {
    const copy = changePasswordCopy(true)
    expect(copy.heading).toBe('Set a new password')
    expect(copy.currentLabel).toBe('Temporary password')
    expect(copy.canCancel).toBe(false)
  })
  it('uses voluntary wording with a way back', () => {
    const copy = changePasswordCopy(false)
    expect(copy.currentLabel).toBe('Current password')
    expect(copy.canCancel).toBe(true)
  })
})

describe('validateChangePassword', () => {
  const ok = { current: 'old-password', next: 'new-password', confirm: 'new-password' }
  it('accepts a valid change', () => expect(validateChangePassword(ok)).toBeNull())
  it('requires the current password', () =>
    expect(validateChangePassword({ ...ok, current: '' })).toBe('Enter your current password'))
  it('uses the 8-character minimum', () =>
    expect(validateChangePassword({ ...ok, next: 'short12', confirm: 'short12' })).toBe('Password must be at least 8 characters'))
  it('rejects a mismatched confirmation', () =>
    expect(validateChangePassword({ ...ok, confirm: 'other-password' })).toBe('Passwords do not match'))
  it('rejects reusing the current password', () =>
    expect(validateChangePassword({ ...ok, next: ok.current, confirm: ok.current })).toBe(
      'New password must be different from your current password'
    ))
})
