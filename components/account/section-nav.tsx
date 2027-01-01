export type SectionLink = { href: string; label: string }

/** Jump links to the sections of a long profile page, so it stays easy to move around on a phone. */
export function SectionNav({ links }: { links: readonly SectionLink[] }) {
  return (
    <nav aria-label="Profile sections" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {links.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-full border border-warmborder bg-white px-4 text-sm font-semibold text-ink-700 no-underline hover:border-ink-400 hover:text-ink-950"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
