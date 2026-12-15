import { NextRequest } from 'next/server'
import { getDb } from '@/lib/mongodb'

export function jsonRequest(url: string, method: string, body?: unknown) {
  return new NextRequest(new URL(url, 'http://localhost'), {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export async function insertUser(fields: Record<string, unknown> = {}) {
  const { insertedId } = await (await getDb()).collection('users').insertOne({ email: 'u@example.com', ...fields })
  return insertedId.toString()
}

export const sessionFor = (id: string, role: 'admin' | 'user' = 'user') => ({
  user: { id, role, mustChangePassword: false },
  expires: '',
})

export async function activity() {
  return (await getDb()).collection('activity').find({}).toArray()
}
