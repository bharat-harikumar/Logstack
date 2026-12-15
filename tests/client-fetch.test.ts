import { describe, it, expect, vi, afterEach } from 'vitest'

vi.mock('next-auth/react', () => ({ signOut: vi.fn(() => Promise.resolve()) }))
const { signOut } = await import('next-auth/react')
const { fetchLogsPage } = await import('@/lib/hooks/useLogs')
const { fetchExportLogs } = await import('@/lib/export/run-export')

afterEach(() => {
  vi.unstubAllGlobals()
  vi.mocked(signOut).mockClear()
})

describe('client fetches', () => {
  it('a 401 from /api/logs signs the user out instead of showing an empty list', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })))
    await expect(fetchLogsPage('')).rejects.toThrow()
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/login' })
  })

  it('export fetches in pages so no single response is huge', async () => {
    const offsets: number[] = []
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      const { offset } = JSON.parse(String(init.body))
      offsets.push(offset)
      const size = Math.min(500, 1200 - offset)
      return new Response(JSON.stringify({ logs: Array.from({ length: size }, (_, i) => ({ id: String(offset + i) })), total: 1200 }))
    }))
    const res = await fetchExportLogs('', undefined)
    expect(offsets).toEqual([0, 500, 1000])
    expect(res.logs).toHaveLength(1200)
    expect(res.capped).toBe(false)
  })

  it('export stops at 5,000 and reports capped', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      const { offset } = JSON.parse(String(init.body))
      return new Response(JSON.stringify({ logs: Array.from({ length: 500 }, (_, i) => ({ id: String(offset + i) })), total: 9000 }))
    }))
    const res = await fetchExportLogs('', undefined)
    expect(res.logs).toHaveLength(5000)
    expect(res).toMatchObject({ total: 9000, capped: true })
  })
})
