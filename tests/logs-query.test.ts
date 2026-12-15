import { describe, it, expect, beforeEach } from 'vitest'
import { ObjectId } from 'mongodb'
import { resetDb } from './setup-mongo'
import { createLog, getLogs, updateLog } from '@/lib/db/logs'
import { parseLogFilters, toSearchParams } from '@/lib/log-filters'

const userA = new ObjectId().toString()
const userB = new ObjectId().toString()
const make = (userId: string, title: string, extra: Record<string, unknown> = {}) =>
  createLog({ userId, date: '2026-12-10', entryType: 'daily_work', title, ...extra })
const titles = (r: { logs: { title: string }[] }) => r.logs.map((l) => l.title)

describe('getLogs filters and sort', () => {
  beforeEach(resetDb)

  it("search 'C++' matches 'Learned C++' and does not throw", async () => {
    await make(userA, 'Learned C++')
    await make(userA, 'Other')
    expect(titles(await getLogs({ userId: userA, searchTerm: 'C++' }))).toEqual(['Learned C++'])
    await expect(getLogs({ userId: userA, searchTerm: '(' })).resolves.toBeDefined()
  })

  it("search 'strong' ignores HTML tag names in descriptions", async () => {
    await make(userA, 'Plain', { description: '<p><strong>bold</strong> words</p>' })
    expect(titles(await getLogs({ userId: userA, searchTerm: 'strong' }))).toEqual([])
    expect(titles(await getLogs({ userId: userA, searchTerm: 'bold' }))).toEqual(['Plain'])
  })

  it('search finds words inside todos and after an edit', async () => {
    const log = await make(userA, 'Has todo', { todos: [{ text: 'call vendor', done: false }] })
    expect(titles(await getLogs({ userId: userA, searchTerm: 'vendor' }))).toEqual(['Has todo'])
    await updateLog(log.id, userA, { title: 'Renamed kiwi' })
    expect(titles(await getLogs({ userId: userA, searchTerm: 'kiwi' }))).toEqual(['Renamed kiwi'])
  })

  it('deadline=overdue uses the browser now string', async () => {
    await make(userA, 'past', { deadline: '2026-12-15T09:59' })
    await make(userA, 'future', { deadline: '2026-12-15T10:01' })
    await make(userA, 'none')
    expect(titles(await getLogs({ userId: userA, deadline: 'overdue', now: '2026-12-15T10:00' }))).toEqual(['past'])
  })

  it('deadline=next7 and deadline=none', async () => {
    await make(userA, 'in3days', { deadline: '2026-12-18T10:00' })
    await make(userA, 'in10days', { deadline: '2026-12-25T10:00' })
    await make(userA, 'none')
    expect(titles(await getLogs({ userId: userA, deadline: 'next7', now: '2026-12-15T10:00' }))).toEqual(['in3days'])
    expect(titles(await getLogs({ userId: userA, deadline: 'none' }))).toEqual(['none'])
  })

  it('openTodos=true returns only logs with an unfinished todo', async () => {
    await make(userA, 'open', { todos: [{ text: 'a', done: true }, { text: 'b', done: false }] })
    await make(userA, 'done', { todos: [{ text: 'a', done: true }] })
    await make(userA, 'none')
    expect(titles(await getLogs({ userId: userA, openTodos: true }))).toEqual(['open'])
  })

  it('sortBy=deadline puts logs without a deadline last in both orders', async () => {
    await make(userA, 'late', { deadline: '2026-12-30T10:00' })
    await make(userA, 'none')
    await make(userA, 'early', { deadline: '2026-12-16T10:00' })
    expect(titles(await getLogs({ userId: userA, sortBy: 'deadline', sortOrder: 'asc' }))).toEqual(['early', 'late', 'none'])
    expect(titles(await getLogs({ userId: userA, sortBy: 'deadline', sortOrder: 'desc' }))).toEqual(['late', 'early', 'none'])
  })

  it('sortBy=entry_type sorts by type', async () => {
    await make(userA, 'w', { entryType: 'win' })
    await make(userA, 'l', { entryType: 'learning' })
    expect(titles(await getLogs({ userId: userA, sortBy: 'entry_type', sortOrder: 'asc' }))).toEqual(['l', 'w'])
  })

  it("user A's query never returns user B's logs", async () => {
    await make(userA, 'mine')
    await make(userB, 'theirs')
    expect(titles(await getLogs({ userId: userA }))).toEqual(['mine'])
    expect(titles(await getLogs({ userId: userA, searchTerm: 'theirs' }))).toEqual([])
  })
})

describe('URL filters', () => {
  it('round-trips through the URL and drops defaults', () => {
    const f = parseLogFilters(new URLSearchParams('search=C%2B%2B&types=win,learning&deadline=overdue&openTodos=1&sortBy=deadline&sortOrder=asc&page=2'))
    expect(f).toMatchObject({ search: 'C++', types: ['win', 'learning'], deadline: 'overdue', openTodos: true, sortBy: 'deadline', sortOrder: 'asc', page: 2 })
    expect(parseLogFilters(toSearchParams(f))).toEqual(f)
    expect(toSearchParams(parseLogFilters(new URLSearchParams())).toString()).toBe('')
  })
  it('ignores junk values instead of failing', () => {
    const f = parseLogFilters(new URLSearchParams('sortBy=evil&page=-4&deadline=soon&perPage=9999'))
    expect(f).toMatchObject({ sortBy: 'date', page: 1, deadline: undefined, perPage: 10 })
  })
})
