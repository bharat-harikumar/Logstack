'use client'

import { CheckCircle2, Clock, KeyRound } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { useRouter } from 'next/navigation'
import type { AdminUserRow } from '@/lib/db/admin-users'
import { initialsFor } from './adminView'

export type UserRowProps = {
  user: AdminUserRow
  isSelf: boolean
  onResetPassword: (user: AdminUserRow) => void
}

const lastSeen = (iso: string | null) => (iso ? `${formatDistanceToNow(new Date(iso))} ago` : 'Never')

function Identity({ user, isSelf, wrap = false }: { user: AdminUserRow; isSelf: boolean; wrap?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
        {initialsFor(user.email)}
      </span>
      <div className="min-w-0">
        <p className={`flex gap-2 ${wrap ? 'items-start' : 'items-center'}`}>
          <span className={`text-sm font-semibold text-foreground ${wrap ? 'min-w-0 break-all' : 'truncate'}`} title={user.email}>
            {user.email}
          </span>
          {isSelf ? (
            <span className="shrink-0 rounded-full border border-primary/40 px-2 py-0.5 text-xs font-semibold text-primary">You</span>
          ) : null}
        </p>
        {user.name ? <p className="truncate text-xs text-muted-foreground">{user.name}</p> : null}
      </div>
    </div>
  )
}

function StatusBadge({ pending }: { pending: boolean }) {
  return pending ? (
    <span
      title="Hasn't replaced the temporary password yet"
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300"
    >
      <Clock className="h-3.5 w-3.5" aria-hidden /> Pending change
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Active
    </span>
  )
}

// Other users: reset their password. Your own row: change it in Settings.
function Action({ user, isSelf, onResetPassword }: UserRowProps) {
  const router = useRouter()
  const label = isSelf ? 'Change password' : 'Reset password'
  return (
    <button
      type="button"
      onClick={() => (isSelf ? router.push('/dashboard/settings') : onResetPassword(user))}
      aria-label={`${label} for ${user.email}`}
      className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted"
    >
      <KeyRound className="h-3.5 w-3.5" aria-hidden /> {label}
    </button>
  )
}

export function UserTableRow(props: UserRowProps) {
  const { user } = props
  return (
    <tr className="border-t border-border">
      <td className="max-w-0 py-3 pl-4 pr-3"><Identity user={user} isSelf={props.isSelf} /></td>
      <td className="px-3 py-3 text-sm capitalize text-foreground">{user.role}</td>
      <td className="px-3 py-3 text-sm tabular-nums text-foreground">{user.logCount}</td>
      <td className="px-3 py-3 text-sm text-muted-foreground">{lastSeen(user.lastLoginAt)}</td>
      <td className="px-3 py-3"><StatusBadge pending={user.mustChangePassword} /></td>
      <td className="py-3 pl-3 pr-4 text-right"><Action {...props} /></td>
    </tr>
  )
}

export function UserCard(props: UserRowProps) {
  const { user } = props
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <Identity user={user} isSelf={props.isSelf} wrap />
      <p className="text-xs text-muted-foreground">
        <span className="capitalize">{user.role}</span> · {user.logCount} logs · last login {lastSeen(user.lastLoginAt).toLowerCase()}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge pending={user.mustChangePassword} />
        <div className="ml-auto"><Action {...props} /></div>
      </div>
    </li>
  )
}
