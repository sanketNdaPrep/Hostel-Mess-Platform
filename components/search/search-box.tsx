'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useRouter } from 'next/navigation'
import { History, LoaderCircle, MapPin, Search, Store, UtensilsCrossed, X } from 'lucide-react'
import { HighlightedText } from '@/components/search/highlighted-text'
import { Button } from '@/components/ui/button'
import { buildSearchHref, cleanQuery, withChange, type SearchState } from '@/lib/discovery/search/params'
import {
  RECENT_SEARCHES_KEY,
  addRecentSearch,
  parseRecentSearches,
  removeRecentSearch,
} from '@/lib/discovery/search/recent'
import {
  SUGGESTION_GROUP_LABELS,
  mapSuggestionRows,
  type Suggestion,
  type SuggestionKind,
} from '@/lib/discovery/search/results'
import { createClient } from '@/utils/supabase/client'
import { cn } from '@/utils/cn'

const SUGGESTION_DELAY_MS = 180
const SUGGESTIONS_PER_GROUP = 4

type Option = {
  id: string
  kind: SuggestionKind | 'recent' | 'free'
  label: string
  sub: string | null
  /** Where the option goes; a search text for everything except a mess. */
  messId: string | null
}

type Remote = { forQuery: string | null; items: Suggestion[]; failed: boolean }

function readRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY)
    return raw ? parseRecentSearches(JSON.parse(raw)) : []
  } catch {
    // Private windows and blocked storage just mean no history.
    return []
  }
}

function writeRecent(list: string[]): void {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list))
  } catch {
    // Not saving a search is harmless.
  }
}

const optionIcons = {
  mess: Store,
  dish: UtensilsCrossed,
  area: MapPin,
  recent: History,
  free: Search,
} as const

type SearchBoxProps = {
  /** Filters kept when a new text is searched (on the search page). */
  base: SearchState
  initialQuery?: string
  size?: 'hero' | 'compact'
  placeholder?: string
}

export function SearchBox({
  base,
  initialQuery = '',
  size = 'compact',
  placeholder = 'Mess, dish or area',
}: SearchBoxProps) {
  const router = useRouter()
  const reactId = useId()
  const listboxId = reactId + '-listbox'
  const inputRef = useRef<HTMLInputElement>(null)
  const fetchedFor = useRef<string | null>(null)
  const [query, setQuery] = useState(initialQuery)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [recent, setRecent] = useState<string[]>([])
  const [remote, setRemote] = useState<Remote>({ forQuery: null, items: [], failed: false })

  const trimmed = cleanQuery(query)

  // Suggestions come straight from the database with the student's own session. A newer typing replaces an older answer.
  useEffect(() => {
    if (!open || fetchedFor.current === trimmed) return
    let cancelled = false
    const timer = window.setTimeout(
      async () => {
        try {
          const supabase = createClient()
          const { data, error } = await supabase.rpc('search_suggestions', {
            p_query: trimmed,
            p_limit: SUGGESTIONS_PER_GROUP,
          })
          if (cancelled) return
          if (error) throw error
          fetchedFor.current = trimmed
          setRemote({ forQuery: trimmed, items: mapSuggestionRows(data), failed: false })
        } catch {
          if (cancelled) return
          setRemote((current) => ({ ...current, failed: true }))
        }
      },
      trimmed === '' ? 0 : SUGGESTION_DELAY_MS,
    )
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [open, trimmed])

  const options: Option[] = []
  if (trimmed === '') {
    for (const text of recent) options.push({ id: 'recent:' + text, kind: 'recent', label: text, sub: null, messId: null })
    // Popular choices count only when they are the answer for the empty text, not leftovers of an earlier typing.
    const seen = new Set(recent.map((text) => text.toLowerCase()))
    for (const item of remote.forQuery === '' ? remote.items.filter((entry) => entry.kind !== 'mess' && !seen.has(entry.label.toLowerCase())) : []) {
      options.push({ id: item.kind + ':' + item.label, kind: item.kind, label: item.label, sub: item.sub, messId: null })
    }
  } else {
    options.push({ id: 'free', kind: 'free', label: trimmed, sub: null, messId: null })
    for (const item of remote.items) {
      options.push({ id: item.kind + ':' + (item.messId ?? item.label), kind: item.kind, label: item.label, sub: item.sub, messId: item.messId })
    }
  }

  const loading = open && remote.forQuery !== trimmed && !remote.failed
  const activeOption = activeIndex >= 0 && activeIndex < options.length ? options[activeIndex] : null

  function go(text: string) {
    const clean = cleanQuery(text)
    if (clean) {
      const next = addRecentSearch(readRecent(), clean)
      writeRecent(next)
      setRecent(next)
    }
    setQuery(clean)
    setOpen(false)
    setActiveIndex(-1)
    router.push(buildSearchHref(withChange(base, { q: clean })))
  }

  function choose(option: Option) {
    if (option.kind === 'mess' && option.messId) {
      setOpen(false)
      router.push('/student-dashboard/mess/' + option.messId)
      return
    }
    go(option.label)
  }

  function openPanel() {
    setRecent(readRecent())
    setOpen(true)
  }

  function forgetRecent(text: string) {
    const next = removeRecentSearch(readRecent(), text)
    writeRecent(next)
    setRecent(next)
    setActiveIndex(-1)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openPanel()
        return
      }
      if (options.length === 0) return
      const down = event.key === 'ArrowDown'
      setActiveIndex((current) => {
        if (current === -1) return down ? 0 : options.length - 1
        return (current + (down ? 1 : -1) + options.length) % options.length
      })
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        setOpen(false)
        setActiveIndex(-1)
      }
    } else if (event.key === 'Delete' && open && activeOption?.kind === 'recent') {
      event.preventDefault()
      forgetRecent(activeOption.label)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (open && activeOption) choose(activeOption)
      else go(query)
    }
  }

  let lastHeader: string | null = null

  const hero = size === 'hero'

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false)
          setActiveIndex(-1)
        }
      }}
    >
      <form
        role="search"
        aria-label="Search messes"
        onSubmit={(event) => {
          event.preventDefault()
          go(query)
        }}
        className="flex items-center gap-2"
      >
        <div className="relative min-w-0 flex-1">
          <Search
            className={cn('pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500', hero ? 'h-5 w-5' : 'h-4 w-4')}
            aria-hidden="true"
          />
          <label htmlFor={reactId + '-input'} className="sr-only">
            Search messes, dishes or areas
          </label>
          <input
            ref={inputRef}
            id={reactId + '-input'}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={open && activeOption ? reactId + '-opt-' + activeIndex : undefined}
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={100}
            value={query}
            placeholder={placeholder}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(-1)
              if (!open) openPanel()
            }}
            onFocus={openPanel}
            onKeyDown={onKeyDown}
            className={cn(
              'w-full rounded-xl border border-warmborder bg-white pl-10 pr-11 text-ink-950 shadow-sm outline-none transition placeholder:text-ink-500 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20',
              hero ? 'h-14 text-base' : 'h-11 text-sm',
            )}
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search text"
              onClick={() => {
                setQuery('')
                setActiveIndex(-1)
                inputRef.current?.focus()
              }}
              className="absolute right-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl text-ink-500 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <Button type="submit" size={hero ? 'lg' : 'default'} className={hero ? 'h-14 sm:h-14' : undefined}>
          Search
        </Button>
      </form>

      {open ? (
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-40 mt-2 max-h-[min(70vh,28rem)] overflow-y-auto rounded-2xl border border-warmborder bg-white p-1.5 shadow-card-hover"
        >
          <ul id={listboxId} role="listbox" aria-label="Search suggestions">
            {options.map((option, index) => {
              const Icon = optionIcons[option.kind]
              // Dishes and areas share one "Popular" header while the box is empty.
              const header =
                option.kind === 'free'
                  ? null
                  : option.kind === 'recent'
                    ? 'Recent searches'
                    : trimmed === ''
                      ? 'Popular in Ranchi'
                      : SUGGESTION_GROUP_LABELS[option.kind]
              const showHeader = header !== null && header !== lastHeader
              if (header !== null) lastHeader = header
              const active = index === activeIndex
              return (
                <li key={option.id} role="presentation">
                  {showHeader ? (
                    <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-500">{header}</p>
                  ) : null}
                  <div className={cn('flex items-center rounded-xl', active && 'bg-canvas')}>
                    <div
                      id={reactId + '-opt-' + index}
                      role="option"
                      aria-selected={active}
                      onClick={() => choose(option)}
                      onMouseMove={() => setActiveIndex(index)}
                      className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-950"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        {option.kind === 'free' ? (
                          <span>
                            Search for <strong className="font-semibold">“{option.label}”</strong>
                          </span>
                        ) : (
                          <span className="block truncate">
                            <HighlightedText text={option.label} query={trimmed} />
                          </span>
                        )}
                      </span>
                      {option.sub ? <span className="max-w-[40%] shrink-0 truncate text-xs text-ink-500">{option.sub}</span> : null}
                    </div>
                    {option.kind === 'recent' ? (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={'Remove ' + option.label + ' from recent searches'}
                        onClick={() => forgetRecent(option.label)}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-500 hover:text-ink-950"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="px-3 py-2 text-xs text-ink-500" role="status" aria-live="polite">
            {loading ? (
              <span className="flex items-center gap-2">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                Looking for matches…
              </span>
            ) : remote.failed && remote.forQuery !== trimmed ? (
              'Suggestions are not available right now. Press Enter to search.'
            ) : trimmed !== '' && remote.items.length === 0 && remote.forQuery === trimmed ? (
              'No suggestions. Press Enter to search anyway.'
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
