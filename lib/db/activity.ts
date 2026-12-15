import { ObjectId } from 'mongodb'
import { getDb } from '@/lib/mongodb'

export type ActivityAction =
  | 'signup'
  | 'login'
  | 'log_created'
  | 'log_updated'
  | 'log_deleted'
  | 'password_changed'
  | 'password_reset_by_admin'

export interface ActivityItem {
  id: string
  userId: string
  email: string
  action: ActivityAction
  at: string
  count?: number
}

/**
 * Records what a user did. Never stores log titles or content.
 * Never throws: a failed write must not break the user's action.
 */
export async function recordActivity(userId: string, action: ActivityAction, count?: number): Promise<void> {
  try {
    if (!ObjectId.isValid(userId)) return
    const doc: Record<string, unknown> = { userId: new ObjectId(userId), action, at: new Date() }
    if (count !== undefined) doc.count = count
    await (await getDb()).collection('activity').insertOne(doc)
  } catch (error) {
    console.error('Failed to record activity:', error)
  }
}

/** Newest-first page of activity with each user's email. */
export async function listActivity(opts: { before?: Date; userId?: string; limit?: number } = {}): Promise<{
  items: ActivityItem[]
  nextBefore: string | null
}> {
  const limit = opts.limit ?? 50
  const match: Record<string, unknown> = {}
  if (opts.before) match.at = { $lt: opts.before }
  if (opts.userId && ObjectId.isValid(opts.userId)) match.userId = new ObjectId(opts.userId)

  const docs = await (await getDb())
    .collection('activity')
    .aggregate([
      { $match: match },
      { $sort: { at: -1 } },
      { $limit: limit + 1 },
      { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user', pipeline: [{ $project: { email: 1 } }] } },
    ])
    .toArray()

  const page = docs.slice(0, limit)
  const items = page.map((d) => ({
    id: d._id.toString(),
    userId: d.userId.toString(),
    email: d.user[0]?.email ?? '(deleted user)',
    action: d.action as ActivityAction,
    at: (d.at as Date).toISOString(),
    ...(d.count !== undefined ? { count: d.count as number } : {}),
  }))
  return { items, nextBefore: docs.length > limit ? items[items.length - 1].at : null }
}
