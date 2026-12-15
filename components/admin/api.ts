/** fetch() wrapper for the admin API: returns JSON or throws the server's message. */
export async function adminFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.message || 'Something went wrong')
  return body as T
}
