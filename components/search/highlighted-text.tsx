import { Fragment } from 'react'
import { highlightSegments } from '@/lib/discovery/search/highlight'

/** Shows the letters the student typed in bold. The text itself is never changed. */
export function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = highlightSegments(text, query)
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? (
          <mark key={index} className="rounded-[3px] bg-turmeric-100 px-px text-inherit">
            {segment.text}
          </mark>
        ) : (
          <Fragment key={index}>{segment.text}</Fragment>
        ),
      )}
    </>
  )
}
