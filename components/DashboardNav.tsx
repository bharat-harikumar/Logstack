'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { LogOut, LayoutDashboard, FileText, Search, Settings, Shield, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { GlobalSearchOverlay } from '@/components/search/GlobalSearchOverlay'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { useProfile } from '@/lib/hooks/useProfile'
import { isNavActive } from '@/lib/nav'

const NAV_ITEMS = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Logs', href: '/dashboard/logs', icon: FileText },
]
const ADMIN_ITEM = { name: 'Admin', href: '/dashboard/admin/users', icon: Shield }

export function DashboardNav() {
  const [searchOpen, setSearchOpen] = useState(false)
  // ⌘K / Ctrl+K opens search from any dashboard page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const pathname = usePathname()
  const router = useRouter()
  const { data: session } = useSession()
  const { profile } = useProfile()

  const handleLogout = async () => {
    await signOut({ redirect: false })
    toast.success('Logged out successfully')
    router.push('/login')
    router.refresh()
  }

  if (!session?.user) return null

  const navItems = session.user.role === 'admin' ? [...NAV_ITEMS, ADMIN_ITEM] : NAV_ITEMS

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className="bg-card border-b border-border shadow-lg sticky top-0 z-50 backdrop-blur-xs bg-card/95"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link href="/dashboard" className="flex items-center space-x-2 group">
              <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                <span className="text-white font-bold text-lg">L</span>
              </div>
              <span className="text-xl font-bold bg-linear-to-r from-accent to-accent/70 bg-clip-text text-transparent">
                LogStack
              </span>
            </Link>
            <div className="hidden sm:ml-8 sm:flex sm:space-x-2">
              {navItems.map((item) => {
                const Icon = item.icon
                const isActive = isNavActive(pathname, item.href)
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className="relative"
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <motion.div
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className={`inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-accent text-accent-foreground shadow-lg'
                          : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                      }`}
                    >
                      <Icon className="h-4 w-4 mr-2" />
                      {item.name}
                    </motion.div>
                  </Link>
                )
              })}
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search logs"
              aria-keyshortcuts="Meta+K Control+K"
              className="flex h-9 items-center gap-2 rounded-lg border border-border px-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground sm:w-56 sm:px-3"
            >
              <Search className="h-4 w-4" aria-hidden />
              <span className="hidden flex-1 text-left sm:inline">Search</span>
              <kbd className="hidden rounded border border-border px-1.5 font-mono text-[11px] sm:inline">⌘K</kbd>
            </button>
            <span className="text-sm text-muted-foreground hidden md:block">
              {profile?.full_name || profile?.email || session.user.email}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="rounded-full" aria-label="Open menu">
                  <User className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium">{profile?.full_name || 'User'}</p>
                  <p className="text-xs text-muted-foreground">{profile?.email || session.user.email}</p>
                </div>
                <DropdownMenuSeparator />
                {/* Phones: the top links are hidden below sm, so they live here */}
                {navItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <DropdownMenuItem key={item.href} asChild className="sm:hidden">
                      <Link
                        href={item.href}
                        aria-current={isNavActive(pathname, item.href) ? 'page' : undefined}
                        className={`cursor-pointer ${isNavActive(pathname, item.href) ? 'text-accent' : ''}`}
                      >
                        <Icon className="mr-2 h-4 w-4" />
                        {item.name}
                      </Link>
                    </DropdownMenuItem>
                  )
                })}
                <DropdownMenuSeparator className="sm:hidden" />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/settings" className="cursor-pointer">
                    <Settings className="mr-2 h-4 w-4" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
      <GlobalSearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </motion.nav>
  )
}
