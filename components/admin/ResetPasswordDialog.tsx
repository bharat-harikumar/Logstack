'use client'

import { useState } from 'react'
import { AlertTriangle, KeyRound, Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { AdminUserRow } from '@/lib/db/admin-users'
import { adminFetch } from './api'
import { SharePassword } from './TempPasswordField'

// Mounted only while a user is selected, so nothing survives a close.
export function ResetPasswordDialog({
  user,
  onClose,
  onReset,
}: {
  user: AdminUserRow
  onClose: () => void
  onReset: (userId: string) => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tempPassword, setTempPassword] = useState<string | null>(null)

  async function reset() {
    setSaving(true)
    setError(null)
    try {
      const res = await adminFetch<{ tempPassword: string }>(`/api/admin/users/${user.id}/reset-password`, { method: 'POST' })
      setTempPassword(res.tempPassword)
      onReset(user.id)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="flex items-center gap-2">
          <KeyRound className="h-5 w-5" /> {tempPassword ? 'Password reset' : 'Reset password'}
        </DialogTitle>
        <DialogDescription className="truncate" title={user.email}>{user.email}</DialogDescription>
        {tempPassword ? (
          <div className="mt-2 flex flex-col gap-4">
            <SharePassword email={user.email} password={tempPassword} />
            <Button type="button" onClick={onClose}>Done</Button>
          </div>
        ) : (
          <div className="mt-2 flex flex-col gap-4">
            <p className="flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden />
              This makes a temporary password and signs them out on every device within 5 minutes. They must set their own password at the next sign-in.
            </p>
            {error ? (
              <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
              <Button type="button" onClick={() => void reset()} disabled={saving} autoFocus className="gap-2">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                {saving ? 'Resetting…' : 'Reset password'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
