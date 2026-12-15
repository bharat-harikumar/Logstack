/** Whether a top-nav item is the current section. "Dashboard" matches only itself. */
export function isNavActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard'
  // The Admin item links to Users but covers every admin page.
  const section = href.startsWith('/dashboard/admin') ? '/dashboard/admin' : href
  return pathname === section || pathname.startsWith(section + '/')
}
