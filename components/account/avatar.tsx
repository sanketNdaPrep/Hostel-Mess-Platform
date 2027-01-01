import Image from 'next/image'
import { profileInitial } from '@/lib/profile/identity'
import { cn } from '@/utils/cn'

/**
 * A round profile picture, or the person's initial when they have not added one.
 * `url` is a short-lived signed link, so the image is always `unoptimized` (it must not go through /_next/image).
 */
export function Avatar({
  name,
  url,
  sizeClass = 'h-16 w-16',
  textClass = 'text-3xl',
  className,
}: {
  name: string | null | undefined
  url: string | null
  sizeClass?: string
  textClass?: string
  className?: string
}) {
  if (url) {
    return (
      <Image
        src={url}
        alt="Your profile picture"
        width={128}
        height={128}
        unoptimized
        className={cn('shrink-0 rounded-full bg-brand-400 object-cover', sizeClass, className)}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-brand-400 font-display font-extrabold text-ink-950',
        sizeClass,
        textClass,
        className,
      )}
    >
      {profileInitial(name)}
    </span>
  )
}
