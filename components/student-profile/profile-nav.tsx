import { SectionNav, type SectionLink } from '@/components/account/section-nav'

const LINKS: readonly SectionLink[] = [
  { href: '#details', label: 'Details' },
  { href: '#plans', label: 'Plans' },
  { href: '#my-tiffin', label: 'My tiffin' },
  { href: '#payments', label: 'Payments' },
  { href: '#disputes', label: 'Disputes' },
  { href: '#notifications', label: 'Notifications' },
  { href: '#security', label: 'Security' },
]

export function ProfileNav() {
  return <SectionNav links={LINKS} />
}
