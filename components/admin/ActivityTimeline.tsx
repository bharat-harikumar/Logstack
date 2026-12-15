'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import { formatDistanceToNow, format } from 'date-fns'
import { FilePlus2, FilePen, FileX2, KeyRound, LogIn, UserPlus, Loader2 } from 'lucide-react'
import type { ActivityAction, ActivityItem } from '@/lib/db/activity'
import { Button } from '@/components/ui/button'
import { adminFetch } from './api'
import { describeActivity } from './adminView'

const ICONS: Record<ActivityAction, typeof LogIn> = {
  signup: UserPlus,
  login: LogIn,
  log_created: FilePlus2,
  log_updated: FilePen,
  log_deleted: FileX2,
  password_changed: KeyRound,
  password_reset_by_admin: KeyRound,
}

export function ActivityTimeline() {
  const { data, error, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage, refetch } = useInfiniteQuery({
    queryKey: ['admin', 'activity'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      adminFetch<{ items: ActivityItem[]; nextBefore: string | null }>(
        `/api/admin/activity${pageParam ? `?before=${encodeURIComponent(pageParam)}` : ''}`
      ),
    getNextPageParam: (last) => last.nextBefore,
  })
  const items = data?.pages.flatMap((p) => p.items) ?? []

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <div role="alert" className="flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {(error as Error).message}
          <button type="button" onClick={() => void refetch()} className="text-xs font-semibold">Retry</button>
        </div>
      ) : null}
      <section className="divide-y divide-border rounded-xl border border-border bg-card">
        {items.length === 0 ? (
          <div className="p-4 text-sm text-muted-foreground">{isLoading ? 'Loading activity…' : 'No activity yet'}</div>
        ) : (
          items.map((item) => {
            const Icon = ICONS[item.action] ?? LogIn
            return (
              <article key={item.id} className="flex items-start gap-3 p-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Icon className="h-4 w-4" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground">
                    <span className="break-all font-semibold">{item.email}</span> {describeActivity(item.action, item.count)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground" title={format(new Date(item.at), 'PPpp')}>
                    {formatDistanceToNow(new Date(item.at))} ago
                  </p>
                </div>
              </article>
            )
          })
        )}
      </section>
      {hasNextPage ? (
        <Button type="button" variant="outline" onClick={() => void fetchNextPage()} disabled={isFetchingNextPage} className="gap-2 self-center">
          {isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Load more
        </Button>
      ) : null}
    </div>
  )
}
