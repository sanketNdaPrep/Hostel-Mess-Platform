/** Jump links to the sections of the profile page, so a long page stays easy to move around on a phone. */
const LINKS = [
  { href: '#details', label: 'Details' },
  { href: '#plans', label: 'Plans' },
  { href: '#my-tiffin', label: 'My tiffin' },
  { href: '#payments', label: 'Payments' },
  { href: '#disputes', label: 'Disputes' },
  { href: '#notifications', label: 'Notifications' },
  { href: '#security', label: 'Security' },
] as const

export function ProfileNav() {
  return (
    <nav aria-label="Profile sections" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {LINKS.map((link) => (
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
