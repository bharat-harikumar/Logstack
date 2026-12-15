'use client'

import { Copy } from 'lucide-react'
import { toast } from 'sonner'

export async function copyToClipboard(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast.success('Copied')
  } catch {
    toast.error("Couldn't copy. Select and copy it manually")
  }
}

// Shown once after a reset: the admin shares this by hand.
export function SharePassword({ email, password }: { email: string; password: string }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <p className="text-sm text-muted-foreground">
        Share this temporary password with <span className="font-semibold text-foreground">{email}</span>
      </p>
      <div className="mt-3 flex items-center gap-2">
        <code className="min-w-0 flex-1 select-all break-all rounded-md bg-muted px-3 py-2 font-mono text-base text-foreground">
          {password}
        </code>
        <button
          type="button"
          onClick={() => void copyToClipboard(password)}
          aria-label="Copy password"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground"
        >
          <Copy className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Shown once. Send it to them. They&apos;ll choose their own password when they sign in.
      </p>
    </div>
  )
}
