import type { userStats } from './adminView'

export function UsersHeader({ stats }: { stats: ReturnType<typeof userStats> }) {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  return (
    <div>
      <h1 className="text-2xl font-semibold text-foreground">Users</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {plural(stats.total, 'account')} · {plural(stats.admins, 'admin')} · {stats.pending} pending password change
      </p>
    </div>
  )
}
