import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { AdminTabs } from '@/components/admin/AdminTabs'

// Server-side check on top of the proxy: non-admins never render admin pages.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)
  if (session?.user?.role !== 'admin') redirect('/dashboard')
  return (
    <div className="space-y-6">
      <AdminTabs />
      {children}
    </div>
  )
}
