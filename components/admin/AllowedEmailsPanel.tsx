'use client'

import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, MailPlus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { adminFetch } from './api'

type Allowed = { email: string; addedAt: string }

export function AllowedEmailsPanel() {
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'allowed-emails'],
    queryFn: () => adminFetch<{ emails: Allowed[] }>('/api/admin/allowed-emails'),
  })
  const add = useMutation({
    mutationFn: (value: string) =>
      adminFetch<{ status: 'added' | 'exists' }>('/api/admin/allowed-emails', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: value }),
      }),
    onSuccess: (res) => {
      toast.success(res.status === 'exists' ? 'Already invited' : 'Invited. They can sign up now')
      setEmail('')
      void qc.invalidateQueries({ queryKey: ['admin', 'allowed-emails'] })
    },
    onError: (e) => toast.error((e as Error).message),
  })
  const remove = useMutation({
    mutationFn: (value: string) =>
      adminFetch(`/api/admin/allowed-emails?email=${encodeURIComponent(value)}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'allowed-emails'] }),
    onError: (e) => toast.error((e as Error).message),
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (email.trim()) add.mutate(email.trim())
  }

  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-foreground">Invites</h2>
      <p className="mt-1 text-sm text-muted-foreground">Only these emails can sign up. Existing accounts aren&apos;t affected.</p>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="invite-email" className="sr-only">Email to invite</label>
        <Input
          id="invite-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
          required
          className="sm:max-w-sm"
        />
        <Button type="submit" disabled={add.isPending} className="gap-2">
          {add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />} Invite
        </Button>
      </form>
      <div className="mt-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading invites…</p>
        ) : error ? (
          <p role="alert" className="text-sm text-red-300">{(error as Error).message}</p>
        ) : data && data.emails.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {data.emails.map((item) => (
              <li key={item.email} className="inline-flex items-center gap-1 rounded-full border border-border py-1 pl-3 pr-1 text-sm text-foreground">
                <span className="break-all">{item.email}</span>
                <button
                  type="button"
                  onClick={() => remove.mutate(item.email)}
                  aria-label={`Remove invite for ${item.email}`}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No pending invites. Used invites are removed when the person signs up</p>
        )}
      </div>
    </Card>
  )
}
