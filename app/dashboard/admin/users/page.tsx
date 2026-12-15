'use client'

import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import { Card } from '@/components/ui/card'
import type { AdminUserRow } from '@/lib/db/admin-users'
import { AllowedEmailsPanel } from '@/components/admin/AllowedEmailsPanel'
import { ResetPasswordDialog } from '@/components/admin/ResetPasswordDialog'
import { UsersHeader } from '@/components/admin/UsersHeader'
import { UsersTable } from '@/components/admin/UsersTable'
import { UsersToolbar } from '@/components/admin/UsersToolbar'
import { adminFetch } from '@/components/admin/api'
import { filterUsers, userStats, type UserFilter } from '@/components/admin/adminView'

export default function AdminUsersPage() {
  const { data: session } = useSession()
  const qc = useQueryClient()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<UserFilter>('all')
  const [resetting, setResetting] = useState<AdminUserRow | null>(null)
  const { data, error, refetch } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => adminFetch<{ users: AdminUserRow[] }>('/api/admin/users'),
  })
  const users = useMemo(() => data?.users ?? [], [data])
  const stats = useMemo(() => userStats(users), [users])
  const visible = useMemo(() => filterUsers(users, query, filter), [users, query, filter])

  return (
    <div className="space-y-6">
      <UsersHeader stats={stats} />
      <AllowedEmailsPanel />
      <Card className="flex flex-col gap-4 p-5">
        <UsersToolbar query={query} onQueryChange={setQuery} filter={filter} onFilterChange={setFilter} />
        <UsersTable
          users={visible}
          currentUserId={session?.user?.id ?? ''}
          error={error ? (error as Error).message : null}
          onRetry={() => void refetch()}
          hasFilters={query.trim() !== '' || filter !== 'all'}
          onClearFilters={() => {
            setQuery('')
            setFilter('all')
          }}
          query={query}
          onResetPassword={setResetting}
        />
      </Card>
      {resetting ? (
        <ResetPasswordDialog
          user={resetting}
          onClose={() => setResetting(null)}
          onReset={() => void qc.invalidateQueries({ queryKey: ['admin'] })}
        />
      ) : null}
    </div>
  )
}
