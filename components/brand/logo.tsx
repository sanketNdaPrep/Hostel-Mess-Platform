import Image from 'next/image'
import { cn } from '@/utils/cn'

type LogoMarkProps = {
  /** Rendered width and height in CSS pixels. */
  size?: number
  className?: string
  priority?: boolean
}

/**
 * The official HostelMess app icon (a tiffin carrier with a fork and knife, a meal calendar and a
 * "served" toggle). The picture is decorative wherever the name "HostelMess" is written next to it.
 */
export function LogoMark({ size = 40, className, priority = false }: LogoMarkProps) {
  const source = size > 48 ? '/brand/logo-192.png' : '/brand/logo-96.png'
  return (
    <Image
      src={source}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      priority={priority}
      className={cn('shrink-0 select-none', className)}
      style={{ width: size, height: size }}
    />
  )
}
