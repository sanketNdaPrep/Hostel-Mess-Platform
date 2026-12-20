'use client'

import Image from 'next/image'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

type PictureTileProps = {
  url: string
  alt: string
  title: string
  subtitle?: string | null
  deleting: boolean
  onDelete: () => void
}

/** One saved picture with its label and a delete button (44px tall for thumbs). */
export function PictureTile({ url, alt, title, subtitle, deleting, onDelete }: PictureTileProps) {
  return (
    <li className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="relative aspect-[4/3] bg-slate-100">
        <Image src={url} alt={alt} fill sizes="(max-width: 640px) 50vw, 200px" className="object-cover" />
      </div>
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
          {subtitle ? <p className="truncate text-xs text-slate-500">{subtitle}</p> : null}
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-11 shrink-0 p-0 text-rose-700"
          disabled={deleting}
          onClick={onDelete}
          aria-label={`Delete ${title}`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </li>
  )
}
