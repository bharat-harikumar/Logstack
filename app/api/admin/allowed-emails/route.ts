import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/admin-guard'
import { addAllowedEmail, listAllowedEmails, removeAllowedEmail } from '@/lib/db/allowed-emails'

const emailSchema = z.object({ email: z.email('Enter a valid email').trim() })

// GET /api/admin/allowed-emails
export async function GET() {
  const g = await requireAdmin()
  if ('response' in g) return g.response
  return NextResponse.json({ emails: await listAllowedEmails() })
}

// POST /api/admin/allowed-emails { email }
export async function POST(request: NextRequest) {
  const g = await requireAdmin()
  if ('response' in g) return g.response
  const parsed = emailSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0].message }, { status: 400 })
  }
  const status = await addAllowedEmail(parsed.data.email, g.session.user.id)
  return NextResponse.json({ status })
}

// DELETE /api/admin/allowed-emails?email=
export async function DELETE(request: NextRequest) {
  const g = await requireAdmin()
  if ('response' in g) return g.response
  const email = request.nextUrl.searchParams.get('email')
  if (!email) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'Email is required' }, { status: 400 })
  }
  return NextResponse.json({ removed: await removeAllowedEmail(email) })
}
