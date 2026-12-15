import { ActivityTimeline } from '@/components/admin/ActivityTimeline'

export default function AdminActivityPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Activity</h1>
        <p className="mt-1 text-sm text-muted-foreground">What each account did. Log titles and content are never recorded. Kept for 90 days</p>
      </div>
      <ActivityTimeline />
    </div>
  )
}
