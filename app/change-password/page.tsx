'use client'

import { useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { KeyRound, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/ui/password-input'
import { changePasswordCopy, validateChangePassword } from './changePasswordForm'

export default function ChangePasswordPage() {
  const { data: session, update } = useSession()
  const copy = changePasswordCopy(session?.user?.mustChangePassword === true)
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const problem = validateChangePassword({ current: currentPassword, next: password, confirm: confirmPassword })
    if (problem) {
      toast.error(problem)
      return
    }
    setIsLoading(true)
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword: password }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(body.message || "Couldn't update password")
        return
      }
      // Re-read the flags from the DB so the proxy lets them into the app.
      await update()
      toast.success('Password updated')
      router.replace('/dashboard')
      router.refresh()
    } catch {
      toast.error("Couldn't update password")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <div className="mb-6 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-card">
            <KeyRound className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">{copy.heading}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>
        </div>
        <Card className="mt-8 px-6 py-8 sm:px-10">
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="currentPassword">{copy.currentLabel}</Label>
              <PasswordInput id="currentPassword" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">New password</Label>
              <PasswordInput id="newPassword" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <PasswordInput id="confirmPassword" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
            <Button type="submit" disabled={isLoading} className="w-full gap-2">
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {isLoading ? 'Updating…' : 'Update password'}
            </Button>
          </form>
          {copy.canCancel ? (
            <div className="mt-4 text-center">
              <Link href="/dashboard/settings" className="text-xs font-semibold text-primary hover:text-primary/80">Cancel</Link>
            </div>
          ) : null}
          <p className="mt-6 text-center text-xs text-muted-foreground">
            Not you?{' '}
            <button type="button" onClick={() => void signOut({ callbackUrl: '/login' })} className="font-semibold text-primary hover:text-primary/80">
              Sign out
            </button>
          </p>
        </Card>
      </motion.div>
    </div>
  )
}
