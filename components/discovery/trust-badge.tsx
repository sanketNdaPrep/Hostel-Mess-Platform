import { ShieldCheck } from 'lucide-react'
import type { MessTrust } from '@/lib/discovery/trust'

/** New (no reviews yet) or Verified (10+ reviews, 4.0+). Other states show nothing. */
export function TrustBadge({ trust }: { trust: MessTrust }) {
  if (trust === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-leaf-100 px-2.5 py-1 text-xs font-bold leading-none text-leaf-800">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Verified
      </span>
    )
  }
  if (trust === 'new') {
    return <span className="inline-flex items-center rounded-full bg-turmeric-100 px-2.5 py-1 text-xs font-bold leading-none text-turmeric-800">New</span>
  }
  return null
}
