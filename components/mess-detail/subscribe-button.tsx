'use client'

import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { MessCheckoutDialog } from '@/components/discovery/mess-checkout-dialog'
import { Button } from '@/components/ui/button'
import type { DiscoveryMess } from '@/lib/discovery/types'

/** Opens the same manual UPI checkout the discovery cards use. Payment details stay inside the dialog. */
export function SubscribeButton({ mess, className }: { mess: DiscoveryMess; className?: string }) {
  const [open, setOpen] = useState(false)
  // A new key remounts the dialog so each opening starts with a clean plan choice and no old result.
  const [dialogKey, setDialogKey] = useState(0)

  return (
    <>
      <Button
        className={className}
        onClick={() => {
          setDialogKey((current) => current + 1)
          setOpen(true)
        }}
      >
        Subscribe <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Button>
      <MessCheckoutDialog key={dialogKey} mess={mess} open={open} onOpenChange={setOpen} />
    </>
  )
}
